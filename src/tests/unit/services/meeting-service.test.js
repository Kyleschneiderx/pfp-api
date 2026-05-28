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

describe('MeetingService — createChimeSession patient check-in', () => {
    let logger;
    let database;
    let chime;
    let service;

    const prevAppEnv = process.env.APP_ENV;

    beforeEach(() => {
        jest.clearAllMocks();
        process.env.APP_ENV = 'testing';

        logger = { error: jest.fn() };
        database = { models: {} };
        chime = { send: jest.fn() };
        service = new MeetingService({
            logger,
            database,
            helper: {},
            keyManager: {},
            twilio: {},
            chime,
            chimePipelines: {},
            awsStorage: {},
            openai: {},
            stripe: {},
            openAiChat: {},
            queryBuilder: {},
        });
    });

    afterEach(() => {
        process.env.APP_ENV = prevAppEnv;
    });

    it('sets has_patient_entered to true when creating a Chime session within the meeting time window', async () => {
        const now = Date.now();
        const meeting = {
            id: 1,
            slug: 'meet-slug',
            chime_meeting_id: null,
            user_id: 42,
            starts_at: new Date(now - 1800000),  // started 30 min ago
            ends_at: new Date(now + 1800000),    // ends in 30 min
            has_patient_entered: false,
            save: jest.fn().mockResolvedValue(undefined),
        };
        const chimeMeetingResponse = { Meeting: { MeetingId: 'chime-123', MeetingArn: 'arn:...' } };

        chime.send
            .mockResolvedValueOnce(chimeMeetingResponse)
            .mockResolvedValueOnce({ Attendee: { AttendeeId: 'att-1' } });

        await service.createChimeSession(meeting, 42);

        expect(meeting.has_patient_entered).toBe(true);
        expect(meeting.save).toHaveBeenCalledTimes(2);
    });

    it('does not set has_patient_entered when creating a Chime session before the meeting starts', async () => {
        const now = Date.now();
        const meeting = {
            id: 1,
            slug: 'meet-slug',
            chime_meeting_id: null,
            user_id: 42,
            starts_at: new Date(now + 3600000),  // starts in 1 hour
            ends_at: new Date(now + 4500000),    // ends in 1.25 hours
            has_patient_entered: false,
            save: jest.fn().mockResolvedValue(undefined),
        };
        const chimeMeetingResponse = { Meeting: { MeetingId: 'chime-123', MeetingArn: 'arn:...' } };

        chime.send
            .mockResolvedValueOnce(chimeMeetingResponse)
            .mockResolvedValueOnce({ Attendee: { AttendeeId: 'att-1' } });

        await service.createChimeSession(meeting, 42);

        expect(meeting.has_patient_entered).toBe(false);
        expect(meeting.save).toHaveBeenCalledTimes(1);
    });

    it('does not set has_patient_entered when creating a Chime session after the meeting ends', async () => {
        const now = Date.now();
        const meeting = {
            id: 1,
            slug: 'meet-slug',
            chime_meeting_id: null,
            user_id: 42,
            starts_at: new Date(now - 4500000),  // started 1.25 hours ago
            ends_at: new Date(now - 3600000),    // ended 1 hour ago
            has_patient_entered: false,
            save: jest.fn().mockResolvedValue(undefined),
        };
        const chimeMeetingResponse = { Meeting: { MeetingId: 'chime-123', MeetingArn: 'arn:...' } };

        chime.send
            .mockResolvedValueOnce(chimeMeetingResponse)
            .mockResolvedValueOnce({ Attendee: { AttendeeId: 'att-1' } });

        await service.createChimeSession(meeting, 42);

        expect(meeting.has_patient_entered).toBe(false);
        expect(meeting.save).toHaveBeenCalledTimes(1);
    });

    it('does not call save again when has_patient_entered is already true', async () => {
        const now = Date.now();
        const meeting = {
            id: 1,
            slug: 'meet-slug',
            chime_meeting_id: null,
            user_id: 42,
            starts_at: new Date(now - 1800000),
            ends_at: new Date(now + 1800000),
            has_patient_entered: true,
            save: jest.fn().mockResolvedValue(undefined),
        };
        const chimeMeetingResponse = { Meeting: { MeetingId: 'chime-123', MeetingArn: 'arn:...' } };

        chime.send
            .mockResolvedValueOnce(chimeMeetingResponse)
            .mockResolvedValueOnce({ Attendee: { AttendeeId: 'att-1' } });

        await service.createChimeSession(meeting, 42);

        expect(meeting.has_patient_entered).toBe(true);
        expect(meeting.save).toHaveBeenCalledTimes(1);
    });

    it('does not call save when meeting already has a chime_meeting_id and patient already entered', async () => {
        const now = Date.now();
        const chimeMeetingResponse = { Meeting: { MeetingId: 'existing-chime', MeetingArn: 'arn:...' } };

        const meeting = {
            id: 1,
            slug: 'meet-slug',
            chime_meeting_id: 'existing-chime',
            user_id: 42,
            starts_at: new Date(now - 1800000),
            ends_at: new Date(now + 1800000),
            has_patient_entered: true,
            save: jest.fn().mockResolvedValue(undefined),
        };

        chime.send
            .mockResolvedValueOnce(chimeMeetingResponse)
            .mockResolvedValueOnce({ Attendee: { AttendeeId: 'att-1' } });

        await service.createChimeSession(meeting, 42);

        expect(meeting.has_patient_entered).toBe(true);
        expect(meeting.save).not.toHaveBeenCalled();
    });
});

describe('MeetingService — completeMeeting patient check-in gate', () => {
    let logger;
    let database;
    let stripe;
    let keyManager;
    let service;

    const prevAppEnv = process.env.APP_ENV;

    beforeEach(() => {
        jest.clearAllMocks();
        process.env.APP_ENV = 'testing';

        logger = { error: jest.fn() };
        database = {
            models: {
                Users: { findOne: jest.fn() },
            },
        };
        stripe = {
            prices: { retrieve: jest.fn() },
            paymentIntents: { create: jest.fn() },
        };
        keyManager = {
            getActiveKey: jest.fn().mockReturnValue({ key: 'test-key', keyId: 'kid-1' }),
            encrypt: jest.fn().mockReturnValue({
                ciphertext: 'encrypted-soap',
                iv: 'iv-1',
                tag: 'tag-1',
            }),
        };
        service = new MeetingService({
            logger,
            database,
            helper: {},
            keyManager,
            twilio: {},
            chime: {},
            chimePipelines: {},
            awsStorage: {},
            openai: {},
            stripe,
            openAiChat: {},
            queryBuilder: {},
        });
    });

    afterEach(() => {
        process.env.APP_ENV = prevAppEnv;
    });

    function createMeeting(overrides = {}) {
        const benefit = overrides.benefit || null;
        return {
            id: 1,
            slug: 'meet-slug',
            user_id: 42,
            stripe_price_id: 'price-123',
            benefit_id: null,
            amount: 0,
            amount_paid: 0,
            amount_refunded: 0,
            transaction_id: null,
            soap_notes: '',
            completed_at: null,
            status_id: 6,
            has_patient_entered: false,
            encrypt_meta: {},
            dataValues: {},
            benefit: benefit,
            reload: jest.fn().mockResolvedValue(undefined),
            save: jest.fn().mockResolvedValue(undefined),
            ...overrides,
        };
    }

    it('throws UnprocessableEntity when patient has not checked in', async () => {
        const meeting = createMeeting({ has_patient_entered: false });
        const price = { unit_amount: 10000, currency: 'usd', metadata: { duration: '60' } };
        const user = { id: 42, stripe_id: 'cus-123', default_card_id: 'pm-123' };

        database.models.Users.findOne.mockResolvedValue(user);
        stripe.prices.retrieve.mockResolvedValue(price);

        const soapNotes = { subjective: 'S', objective: 'O', assessment: 'A', progress: 'P' };

        await expect(service.completeMeeting(meeting, { soap_notes: soapNotes })).rejects.toThrow(
            'Patient must check in before the visit can be completed and charged.',
        );
    });

    it('completes the meeting and charges when patient has checked in', async () => {
        const meeting = createMeeting({ has_patient_entered: true });
        const price = { unit_amount: 10000, currency: 'usd', metadata: { duration: '60' } };
        const user = { id: 42, stripe_id: 'cus-123', default_card_id: 'pm-123' };

        database.models.Users.findOne.mockResolvedValue(user);
        stripe.prices.retrieve.mockResolvedValue(price);
        stripe.paymentIntents.create.mockResolvedValue({ id: 'pi-123' });

        const soapNotes = { subjective: 'S', objective: 'O', assessment: 'A', progress: 'P' };

        const result = await service.completeMeeting(meeting, { soap_notes: soapNotes });

        expect(result.has_patient_entered).toBe(true);
        expect(stripe.paymentIntents.create).toHaveBeenCalledWith(
            expect.objectContaining({
                amount: 10000,
                confirm: true,
                off_session: true,
            }),
        );
        expect(meeting.transaction_id).toBe('pi-123');
        expect(meeting.status_id).toBe(8);
    });

    it('does not charge when patient has checked in but amount is 0', async () => {
        const meeting = createMeeting({
            has_patient_entered: true,
            benefit: { percent_off: 100 },
        });
        const price = { unit_amount: 10000, currency: 'usd', metadata: { duration: '60' } };
        const user = { id: 42, stripe_id: 'cus-123', default_card_id: 'pm-123' };

        database.models.Users.findOne.mockResolvedValue(user);
        stripe.prices.retrieve.mockResolvedValue(price);

        const soapNotes = { subjective: 'S', objective: 'O', assessment: 'A', progress: 'P' };

        await service.completeMeeting(meeting, { soap_notes: soapNotes });

        expect(stripe.paymentIntents.create).not.toHaveBeenCalled();
        expect(meeting.amount_paid).toBe(0);
    });
});
