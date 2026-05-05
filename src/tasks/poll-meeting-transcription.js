export default ({ logger, meetingService }) => {
    const name = 'Poll Meeting Transcription';

    return {
        name: name,
        schedule: '* * * * *',
        process: async () => {
            return;
            logger.info(`Starting task [${name}]`);
            try {
                await meetingService.pollTranscriptionResults();
            } catch (error) {
                logger.error(`[${name}] task failed`, error);
            }
        },
    };
};
