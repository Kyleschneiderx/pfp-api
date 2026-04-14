export default ({ logger, mailingListService }) => {
    const name = 'Sync SendGrid contact import jobs';

    return {
        name,
        schedule: '*/2 * * * *',
        process: async () => {
            logger.info(`Starting task [${name}]`);
            try {
                await mailingListService.processPendingSendgridImportJobs();
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
