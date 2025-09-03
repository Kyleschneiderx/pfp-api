export default ({ socket, logger, socketChatProviderController }) => {
    logger.info('Socket [chat-provider] connected');

    socketChatProviderController.namespace = 'chat-provider';

    const namespace = socket.of('/chat-provider');

    namespace.on('connection', (nsocket) => {
        socketChatProviderController.handleOnConnect(nsocket);

        nsocket.on('message', async (data, ack) => socketChatProviderController.handleOnMessage(nsocket, data, ack));

        nsocket.on('join', async (data, ack) => socketChatProviderController.handleOnJoin(nsocket, data, ack));

        nsocket.on('leave', async (data, ack) => socketChatProviderController.handleOnLeave(nsocket, data, ack));

        nsocket.on('disconnect', (reason) => socketChatProviderController.handleOnDisconnect(nsocket, reason));

        nsocket.on('connect_error', (error) => socketChatProviderController.handleOnConnectError(nsocket, error));

        nsocket.on('error', (error) => socketChatProviderController.handleOnError(nsocket, error));
    });
};
