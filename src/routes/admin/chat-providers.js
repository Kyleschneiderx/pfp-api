import express from 'express';

export default ({ chatProviderControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(chatProviderControllerAdmin);

    router.get('/', resolver.resolve('handleGetConversationsRoute'));

    router.get('/:conversationId', resolver.resolve('handleGetConversationRoute'));

    router.get('/:conversationId/messages', resolver.resolve('handleGetMessagesRoute'));

    router.post('/:conversationId/messages', resolver.resolve('handlePostMessageRoute'));

    return router;
};
