import express from 'express';

export default ({ chatProviderController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(chatProviderController);

    router.get('/', resolver.resolve('handleGetConversationsRoute'));

    router.get('/:conversationId', resolver.resolve('handleGetConversationRoute'));

    router.get('/:conversationId/messages', resolver.resolve('handleGetMessagesRoute'));

    router.post('/:conversationId/messages', resolver.resolve('handlePostMessageRoute'));

    return router;
};
