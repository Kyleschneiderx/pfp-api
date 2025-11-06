export default ({ logger, loggerService }) => {
    const name = 'Cleanup API Logs';

    return {
        name: name,
        schedule: '0 0 * * *',
        process: async () => {
            logger.info(`Starting task [${name}]`);
            try {
                await loggerService.removeApiLogs();
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
