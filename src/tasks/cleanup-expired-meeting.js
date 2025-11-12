export default ({ logger, meetingService }) => {
    const name = 'Cleanup Expired Meeting';

    return {
        name: name,
        schedule: '*/5 * * * *',
        process: async () => {
            logger.info(`Starting task [${name}]`);
            try {
                await meetingService.cleanupExpiredMeeting();
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
