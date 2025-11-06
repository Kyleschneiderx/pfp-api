import express from 'express';

export default ({ chatProviderController }) => {
    const router = express.Router();

    router.get('/', chatProviderController.handleGetConversationsRoute.bind(chatProviderController));

    router.get('/:conversationId', chatProviderController.handleGetConversationRoute.bind(chatProviderController));

    router.get('/:conversationId/messages', chatProviderController.handleGetMessagesRoute.bind(chatProviderController));

    router.post('/:conversationId/messages', chatProviderController.handlePostMessageRoute.bind(chatProviderController));

    return router;
};
