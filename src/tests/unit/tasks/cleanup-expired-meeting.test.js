import { jest } from '@jest/globals';
import { Op } from 'sequelize';
import { CANCELED_STATUS_ID } from '../../../../src/constants/index.js';
import cleanupExpiredMeetingTask from '../../../../src/tasks/cleanup-expired-meeting.js';

describe('Cleanup Expired Meeting Task', () => {
    let logger;
    let meetingService;
    let calendarConnectionService;
    let database;
    let task;

    const EXPIRED_MEETING_1 = { id: 100, google_event_id: 'gcal-event-1' };
    const EXPIRED_MEETING_2 = { id: 101, google_event_id: 'gcal-event-2' };
    const EXPIRED_MEETING_NO_EVENT = { id: 102, google_event_id: null };

    beforeEach(() => {
        jest.clearAllMocks();

        logger = {
            info: jest.fn(),
            error: jest.fn(),
        };

        meetingService = {
            cleanupExpiredMeeting: jest.fn().mockResolvedValue(undefined),
        };

        calendarConnectionService = {
            deleteCalendarEvent: jest.fn().mockResolvedValue({ deleted: true }),
        };

        database = {
            models: {
                Meetings: {
                    findAll: jest.fn().mockResolvedValue([EXPIRED_MEETING_1, EXPIRED_MEETING_2, EXPIRED_MEETING_NO_EVENT]),
                },
            },
        };

        task = cleanupExpiredMeetingTask({ logger, meetingService, calendarConnectionService, database });
    });

    it('calls cleanupExpiredMeeting first', async () => {
        await task.process();

        expect(meetingService.cleanupExpiredMeeting).toHaveBeenCalledTimes(1);
        expect(logger.info).toHaveBeenCalledWith('Starting task [Cleanup Expired Meeting]');
    });

    it('finds expired meetings with google_event_id after cleanup', async () => {
        await task.process();

        expect(database.models.Meetings.findAll).toHaveBeenCalledWith({
            attributes: ['id', 'google_event_id'],
            where: {
                status_id: CANCELED_STATUS_ID,
                cancel_note: 'Visit expired',
                google_event_id: { [Op.ne]: null },
            },
        });
    });

    it('deletes Google Calendar events for expired meetings', async () => {
        await task.process();

        expect(calendarConnectionService.deleteCalendarEvent).toHaveBeenCalledWith(EXPIRED_MEETING_1.id);
        expect(calendarConnectionService.deleteCalendarEvent).toHaveBeenCalledWith(EXPIRED_MEETING_2.id);
    });

    it('handles per-meeting calendar deletion errors without stopping', async () => {
        calendarConnectionService.deleteCalendarEvent
            .mockResolvedValueOnce({ deleted: true })
            .mockRejectedValueOnce(new Error('Event not found'))
            .mockResolvedValueOnce({ deleted: true });

        await task.process();

        expect(logger.error).toHaveBeenCalledWith(
            expect.stringContaining('Failed to delete Google Calendar event for meeting'),
            expect.any(Error),
        );
    });

    it('returns early when no expired meetings have google_event_id', async () => {
        database.models.Meetings.findAll.mockResolvedValue([]);

        await task.process();

        expect(calendarConnectionService.deleteCalendarEvent).not.toHaveBeenCalled();
    });

    it('logs error and continues when cleanupExpiredMeeting fails', async () => {
        meetingService.cleanupExpiredMeeting.mockRejectedValue(new Error('DB error'));

        await task.process();

        expect(logger.error).toHaveBeenCalledWith('[Cleanup Expired Meeting] task failed', expect.any(Error));
    });

    it('skips meetings without google_event_id', async () => {
        database.models.Meetings.findAll.mockResolvedValue([EXPIRED_MEETING_1]);

        await task.process();

        expect(calendarConnectionService.deleteCalendarEvent).toHaveBeenCalledTimes(1);
        expect(calendarConnectionService.deleteCalendarEvent).toHaveBeenCalledWith(EXPIRED_MEETING_1.id);
        expect(calendarConnectionService.deleteCalendarEvent).not.toHaveBeenCalledWith(EXPIRED_MEETING_NO_EVENT.id);
    });
});
