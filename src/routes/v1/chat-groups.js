import express from 'express';

export default ({ chatGroupController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(chatGroupController);

    router.get('/', resolver.resolve('handleGetGroupsRoute'));

    router.get('/:conversationId', resolver.resolve('handleGetGroupRoute'));

    router.post('/:conversationId/participants/:participantId', resolver.resolve('handleJoinGroupRoute'));

    router.post('/:conversationId/messages', resolver.resolve('handlePostGroupMessageRoute'));

    router.get('/:conversationId/messages', resolver.resolve('handleGetMessagesRoute'));

    return router;
};
