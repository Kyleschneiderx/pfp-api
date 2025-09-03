import express from 'express';

export default ({ chatGroupController }) => {
    const router = express.Router();

    router.post('/', chatGroupController.handleCreateGroupRoute.bind(chatGroupController));

    router.get('/', chatGroupController.handleGetGroupsRoute.bind(chatGroupController));

    router.get('/:conversationId', chatGroupController.handleGetGroupRoute.bind(chatGroupController));

    router.delete('/:conversationId', chatGroupController.handleDeleteGroupRoute.bind(chatGroupController));

    router.post('/:conversationId/participants/:participantId', chatGroupController.handleJoinGroupRoute.bind(chatGroupController));

    router.delete('/:conversationId/participants/:participantId', chatGroupController.handleKickGroupParticipantRoute.bind(chatGroupController));

    router.post('/:conversationId/messages', chatGroupController.handlePostGroupMessageRoute.bind(chatGroupController));

    router.get('/:conversationId/messages', chatGroupController.handleGetMessagesRoute.bind(chatGroupController));

    router.delete('/:conversationId/messages/:messageId', chatGroupController.handleDeleteGroupMessageRoute.bind(chatGroupController));

    return router;
};
