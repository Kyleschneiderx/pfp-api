import express from 'express';

export default ({ chatGroupControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(chatGroupControllerAdmin);

    router.post('/', resolver.resolve('handleCreateGroupRoute'));

    router.get('/', resolver.resolve('handleGetGroupsRoute'));

    router.get('/:conversationId', resolver.resolve('handleGetGroupRoute'));

    router.delete('/:conversationId', resolver.resolve('handleDeleteGroupRoute'));

    router.post('/:conversationId/participants/:participantId', resolver.resolve('handleJoinGroupRoute'));

    router.delete('/:conversationId/participants/:participantId', resolver.resolve('handleKickGroupParticipantRoute'));

    router.post('/:conversationId/messages', resolver.resolve('handlePostGroupMessageRoute'));

    router.get('/:conversationId/messages', resolver.resolve('handleGetMessagesRoute'));

    router.delete('/:conversationId/messages/:messageId', resolver.resolve('handleDeleteGroupMessageRoute'));

    return router;
};
