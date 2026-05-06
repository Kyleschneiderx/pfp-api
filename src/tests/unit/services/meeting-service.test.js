import { jest } from '@jest/globals';
import { NotFoundException as ChimeMeetingNotFoundException } from '@aws-sdk/client-chime-sdk-meetings';
import {
    DeleteMediaCapturePipelineCommand,
    NotFoundException as ChimeMediaPipelineNotFoundException,
} from '@aws-sdk/client-chime-sdk-media-pipelines';
import MeetingService from '../../../services/meeting-service.js';
import { CANCELED_STATUS_ID, COMPLETE_STATUS_ID, UPCOMING_STATUS_ID } from '../../../constants/index.js';
import { Sequelize } from 'sequelize';

describe('MeetingService — reconcile orphan Chime media pipelines', () => {
    let logger;
    let database;
    let chime;
    let chimePipelines;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn(), info: jest.fn() };
        database = {
            models: {
                Meetings: {
                    findAll: jest.fn().mockResolvedValue([]),
                },
            },
        };
        chime = { send: jest.fn() };
        chimePipelines = { send: jest.fn() };
        service = new MeetingService({
            logger,
            database,
            helper: {},
            keyManager: {},
            twilio: {},
            chime,
            chimePipelines,
            awsStorage: {},
            openai: {},
            stripe: {},
            openAiChat: {},
            queryBuilder: {},
        });
    });

    function createMeetingRow(overrides = {}) {
        const row = {
            id: 99,
            slug: 'slug-1',
            chime_meeting_id: 'chime-mid-1',
            chime_media_pipeline_id: 'pipe-1',
            status_id: UPCOMING_STATUS_ID,
            chime_media_pipeline_stop_failed_at: null,
            save: jest.fn().mockResolvedValue(undefined),
            ...overrides,
        };

        return row;
    }

    it('calls delete pipeline when GetMeeting returns not found', async () => {
        const meeting = createMeetingRow();
        database.models.Meetings.findAll.mockResolvedValue([meeting]);
        chime.send.mockRejectedValueOnce(
            new ChimeMeetingNotFoundException({
                message: 'Not Found',
                $metadata: {},
            }),
        );
        chimePipelines.send.mockResolvedValue({});

        await service.reconcileOrphanChimeMediaPipelines();

        expect(chimePipelines.send).toHaveBeenCalledWith(expect.any(DeleteMediaCapturePipelineCommand));
        expect(meeting.chime_media_pipeline_id).toBeNull();
        expect(meeting.chime_media_pipeline_stop_failed_at).toBeNull();
        expect(meeting.save).toHaveBeenCalled();
    });

    it('calls delete pipeline when meeting exists and attendee count is zero', async () => {
        const meeting = createMeetingRow();
        database.models.Meetings.findAll.mockResolvedValue([meeting]);
        chime.send.mockResolvedValueOnce({ Meeting: { MeetingId: 'chime-mid-1' } }).mockResolvedValueOnce({ Attendees: [], NextToken: undefined });

        chimePipelines.send.mockResolvedValue({});

        await service.reconcileOrphanChimeMediaPipelines();

        expect(chimePipelines.send).toHaveBeenCalledTimes(1);
        expect(meeting.chime_media_pipeline_id).toBeNull();
        expect(meeting.save).toHaveBeenCalled();
    });

    it('does not delete pipeline when attendees are present', async () => {
        const meeting = createMeetingRow();
        database.models.Meetings.findAll.mockResolvedValue([meeting]);
        chime.send
            .mockResolvedValueOnce({ Meeting: { MeetingId: 'chime-mid-1' } })
            .mockResolvedValueOnce({ Attendees: [{ AttendeeId: 'a1' }], NextToken: undefined });

        await service.reconcileOrphanChimeMediaPipelines();

        expect(chimePipelines.send).not.toHaveBeenCalled();
        expect(meeting.chime_media_pipeline_id).toBe('pipe-1');
    });

    it('sets stop failed timestamp and keeps pipeline id when delete fails', async () => {
        const meeting = createMeetingRow();
        database.models.Meetings.findAll.mockResolvedValue([meeting]);
        chime.send.mockRejectedValueOnce(
            new ChimeMeetingNotFoundException({
                message: 'Not Found',
                $metadata: {},
            }),
        );
        chimePipelines.send.mockRejectedValueOnce(new Error('AWS throttled'));

        await service.reconcileOrphanChimeMediaPipelines();

        expect(meeting.chime_media_pipeline_id).toBe('pipe-1');
        expect(meeting.chime_media_pipeline_stop_failed_at).toBeInstanceOf(Date);
        expect(meeting.save).toHaveBeenCalled();
    });

    it('clears pipeline id when delete returns pipeline not found in AWS', async () => {
        const meeting = createMeetingRow();
        database.models.Meetings.findAll.mockResolvedValue([meeting]);
        chime.send.mockRejectedValueOnce(
            new ChimeMeetingNotFoundException({
                message: 'Not Found',
                $metadata: {},
            }),
        );
        chimePipelines.send.mockRejectedValueOnce(
            new ChimeMediaPipelineNotFoundException({
                message: 'Unable to find the requested identifier',
                $metadata: {},
            }),
        );

        await service.reconcileOrphanChimeMediaPipelines();

        expect(meeting.chime_media_pipeline_id).toBeNull();
        expect(meeting.chime_media_pipeline_stop_failed_at).toBeNull();
        expect(logger.error).not.toHaveBeenCalled();
    });

    it('excludes rows with a prior stop failure from the candidate query', async () => {
        await service.reconcileOrphanChimeMediaPipelines();

        expect(database.models.Meetings.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    chime_media_pipeline_stop_failed_at: null,
                    status_id: {
                        [Sequelize.Op.notIn]: [COMPLETE_STATUS_ID, CANCELED_STATUS_ID],
                    },
                }),
            }),
        );
    });
});

describe('MeetingService — transcription pending', () => {
    let logger;
    let database;
    let service;
    let awsLambda;
    let awsStorage;
    let keyManager;

    const prevLambdaName = process.env.CHIME_CONCAT_TRANSCRIBE_LAMBDA_NAME;
    const prevBucket = process.env.S3_BUCKET_NAME;
    const prevAppEnv = process.env.APP_ENV;

    beforeEach(() => {
        jest.clearAllMocks();
        process.env.CHIME_CONCAT_TRANSCRIBE_LAMBDA_NAME = 'fn-transcribe';
        process.env.S3_BUCKET_NAME = 'bucket';
        process.env.APP_ENV = 'testing';

        logger = { error: jest.fn(), info: jest.fn() };
        awsLambda = { send: jest.fn().mockResolvedValue({}) };
        awsStorage = {
            fileExists: jest.fn(),
            directoryExists: jest.fn(),
            readToString: jest.fn(),
        };
        keyManager = {
            getActiveKey: jest.fn().mockReturnValue({ key: 'k', keyId: 'kid' }),
            encrypt: jest.fn().mockReturnValue({
                ciphertext: 'cipher',
                iv: 'iv',
                tag: 'tag',
            }),
        };
        database = {
            models: {
                Meetings: {
                    findAll: jest.fn().mockResolvedValue([]),
                },
            },
        };
        service = new MeetingService({
            logger,
            database,
            helper: {},
            keyManager,
            twilio: {},
            chime: {},
            chimePipelines: {},
            awsLambda,
            awsStorage,
            openai: {},
            stripe: {},
            openAiChat: {},
            queryBuilder: {},
        });
    });

    afterEach(() => {
        process.env.CHIME_CONCAT_TRANSCRIBE_LAMBDA_NAME = prevLambdaName;
        process.env.S3_BUCKET_NAME = prevBucket;
        process.env.APP_ENV = prevAppEnv;
    });

    it('pollTranscriptionResults queries transcription_pending instead of complete status', async () => {
        await service.pollTranscriptionResults();

        expect(database.models.Meetings.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    transcription_pending: true,
                    transcription: null,
                },
            }),
        );
    });

    it('triggerChimeTranscription sets transcription_pending after invoke', async () => {
        const meeting = {
            slug: 'meet-1',
            transcription: null,
            transcription_pending: false,
            encrypt_meta: {},
            save: jest.fn().mockResolvedValue(undefined),
        };
        awsStorage.fileExists.mockResolvedValue(false);
        awsStorage.directoryExists.mockResolvedValue(true);

        const result = await service.triggerChimeTranscription(meeting);

        expect(result.invoked).toBe(true);
        expect(meeting.transcription_pending).toBe(true);
        expect(meeting.save).toHaveBeenCalled();
        expect(awsLambda.send).toHaveBeenCalled();
    });

    it('triggerChimeTranscription returns invoked false when already pending', async () => {
        const meeting = {
            slug: 'meet-1',
            transcription: null,
            transcription_pending: true,
            save: jest.fn(),
        };

        const result = await service.triggerChimeTranscription(meeting);

        expect(result.invoked).toBe(false);
        expect(awsLambda.send).not.toHaveBeenCalled();
        expect(meeting.save).not.toHaveBeenCalled();
    });
});

describe('MeetingService — _parseTranscribeOutput', () => {
    let service;

    beforeEach(() => {
        service = new MeetingService({
            logger: { error: jest.fn(), info: jest.fn() },
            database: { models: {} },
            helper: {},
            keyManager: {},
            twilio: {},
            chime: {},
            chimePipelines: {},
            awsLambda: {},
            awsStorage: {},
            openai: {},
            stripe: {},
            openAiChat: {},
            queryBuilder: {},
        });
    });

    it('prefers audio_segments for dialog-style turns', () => {
        const job = {
            results: {
                audio_segments: [
                    {
                        id: 0,
                        transcript: 'Hello there.',
                        start_time: '1.0',
                        end_time: '2.0',
                        speaker_label: 'spk_0',
                        items: [0, 1],
                    },
                    {
                        id: 1,
                        transcript: 'Hi, doctor.',
                        start_time: '2.5',
                        end_time: '3.5',
                        speaker_label: 'spk_1',
                        items: [2, 3],
                    },
                ],
            },
        };

        const segments = service._parseTranscribeOutput(job);

        expect(segments).toEqual([
            { speaker: 'provider', start: 1, end: 2, text: 'Hello there.' },
            { speaker: 'patient', start: 2.5, end: 3.5, text: 'Hi, doctor.' },
        ]);
    });

    it('falls back to merging pronunciation items when audio_segments absent', () => {
        const job = {
            results: {
                speaker_labels: {
                    segments: [
                        {
                            start_time: '0.1',
                            end_time: '0.5',
                            speaker_label: 'spk_0',
                            items: [{ start_time: '0.1', end_time: '0.2' }],
                        },
                    ],
                },
                items: [
                    {
                        type: 'pronunciation',
                        alternatives: [{ content: 'One' }],
                        start_time: '0.1',
                        end_time: '0.2',
                    },
                    {
                        type: 'pronunciation',
                        alternatives: [{ content: 'two' }],
                        start_time: '0.3',
                        end_time: '0.5',
                    },
                ],
            },
        };

        const segments = service._parseTranscribeOutput(job);

        expect(segments).toHaveLength(1);
        expect(segments[0]).toMatchObject({
            speaker: 'provider',
            text: 'One two',
        });
    });
});
