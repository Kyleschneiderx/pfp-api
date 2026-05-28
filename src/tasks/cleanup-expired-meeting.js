import { Op } from 'sequelize';
import { CANCELED_STATUS_ID } from '../constants/index.js';

export default ({ logger, meetingService, calendarConnectionService, database }) => {
    const name = 'Cleanup Expired Meeting';

    return {
        name: name,
        schedule: '*/1 * * * *',
        process: async () => {
            logger.info(`Starting task [${name}]`);
            try {
                await meetingService.cleanupExpiredMeeting();

                // Find meetings that were set to CANCELED and have a linked Google Calendar event
                const expiredMeetings = await database.models.Meetings.findAll({
                    attributes: ['id', 'google_event_id'],
                    where: {
                        status_id: CANCELED_STATUS_ID,
                        cancel_note: 'Visit expired',
                        google_event_id: { [Op.ne]: null },
                    },
                });

                for (const meeting of expiredMeetings) {
                    try {
                        await calendarConnectionService.deleteCalendarEvent(meeting.id);
                    } catch (error) {
                        logger.error(`[${name}] Failed to delete Google Calendar event for meeting ${meeting.id}`, error);
                    }
                }
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
