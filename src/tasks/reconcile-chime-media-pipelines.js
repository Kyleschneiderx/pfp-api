export default ({ logger, meetingService }) => {
    const name = 'Reconcile Chime Media Pipelines';

    return {
        name: name,
        schedule: '*/2 * * * *',
        process: async () => {
            logger.info(`Starting task [${name}]`);
            try {
                await meetingService.reconcileOrphanChimeMediaPipelines();
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
