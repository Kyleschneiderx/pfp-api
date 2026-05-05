export default ({ socket, logger, socketMeetingController }) => {
    logger.info('Socket [meeting] connected');

    socketMeetingController.namespace = 'meeting';

    const namespace = socket.of('/meeting');

    namespace.on('connection', (nsocket) => {
        socketMeetingController.handleOnConnect(nsocket);

        nsocket.on('join', async (data, ack) => socketMeetingController.handleOnJoin(nsocket, data, ack));

        // @deprecated - Chime SDK clients no longer emit these WebRTC signaling events.
        // Chime SDK manages media negotiation internally via GET /v1/meetings/:slug/session.
        nsocket.on('offer', async (data, ack) => socketMeetingController.handleOnOffer(nsocket, data, ack));

        // @deprecated - See 'offer' above.
        nsocket.on('answer', async (data, ack) => socketMeetingController.handleOnAnswer(nsocket, data, ack));

        // @deprecated - See 'offer' above.
        nsocket.on('candidate', async (data, ack) => socketMeetingController.handleOnCandidate(nsocket, data, ack));

        // @deprecated - Audio capture via socket is superseded by Amazon Transcribe via Chime SDK.
        // Use POST /v1/meetings/:slug/transcription to submit TranscriptEvent segments instead.
        nsocket.on('audio', async (data, ack) => socketMeetingController.handleOnAudio(nsocket, data, ack));

        // @deprecated - See 'audio' above.
        nsocket.on('provider_audio', async (data, ack) => socketMeetingController.handleOnProviderAudio(nsocket, data, ack));

        // @deprecated - See 'audio' above.
        nsocket.on('patient_audio', async (data, ack) => socketMeetingController.handleOnPatientAudio(nsocket, data, ack));

        nsocket.on('disconnect', (reason) => socketMeetingController.handleOnDisconnect(nsocket, reason));

        nsocket.on('connect_error', (error) => socketMeetingController.handleOnConnectError(nsocket, error));

        nsocket.on('error', (error) => socketMeetingController.handleOnError(nsocket, error));
    });
};
