export default ({ socket, logger, socketChatGroupController }) => {
    logger.info('Socket [chat-group] connected');

    socketChatGroupController.namespace = 'chat-group';

    const namespace = socket.of('/chat-group');

    namespace.on('connection', (nsocket) => {
        socketChatGroupController.handleOnConnect(nsocket);

        nsocket.on('message', async (data, ack) => socketChatGroupController.handleOnMessage(nsocket, data, ack));

        nsocket.on('join', async (data, ack) => socketChatGroupController.handleOnJoin(nsocket, data, ack));

        nsocket.on('leave', async (data, ack) => socketChatGroupController.handleOnLeave(nsocket, data, ack));

        nsocket.on('disconnect', (reason) => socketChatGroupController.handleOnDisconnect(nsocket, reason));

        nsocket.on('connect_error', (error) => socketChatGroupController.handleOnConnectError(nsocket, error));

        nsocket.on('error', (error) => socketChatGroupController.handleOnError(nsocket, error));
    });
};
