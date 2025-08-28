export default ({ logger, keyManager }) => {
    const name = 'Encrypt Key Rotation';

    return {
        name: name,
        schedule: '0 0 1 */4 *',
        process: async () => {
            logger.info(`Starting task [${name}]`);
            try {
                await keyManager.rotate();
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
