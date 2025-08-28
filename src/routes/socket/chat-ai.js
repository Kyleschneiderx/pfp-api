export default ({ socket, logger, socketChatAiController }) => {
    logger.info('Socket [chat-ai] connected');

    socketChatAiController.namespace = 'chat-ai';

    const namespace = socket.of('/chat-ai');

    namespace.on('connection', (nsocket) => {
        socketChatAiController.handleOnConnect(nsocket);

        nsocket.on('message', async (data, ack) => socketChatAiController.handleOnMessage(nsocket, data, ack));

        nsocket.on('disconnect', (reason) => socketChatAiController.handleOnDisconnect(nsocket, reason));

        nsocket.on('connect_error', (error) => socketChatAiController.handleOnConnectError(nsocket, error));

        nsocket.on('error', (error) => socketChatAiController.handleOnError(nsocket, error));
    });
};
