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
