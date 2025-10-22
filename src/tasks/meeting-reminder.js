export default ({ logger, meetingService, notificationService }) => {
    const name = 'Meeting Reminder';

    return {
        name: name,
        schedule: '*/5 * * * *',
        process: async () => {
            logger.info(`Starting task [${name}]`);
            try {
                const [incomingMeetingList, dailyMeetingList] = await Promise.all([
                    meetingService.getIncomingMeetingReminder(),
                    meetingService.getDailyMeetingReminder(),
                ]);

                if (incomingMeetingList.length > 0) {
                    notificationService.sendPushNotification(
                        incomingMeetingList.map((meeting) => ({
                            user_id: meeting.user_id,
                            description_id: 18,
                        })),
                    );
                }

                if (dailyMeetingList.length > 0) {
                    notificationService.sendPushNotification(
                        dailyMeetingList.map((meeting) => ({
                            user_id: meeting.user_id,
                            description_id: 17,
                        })),
                    );
                }
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
