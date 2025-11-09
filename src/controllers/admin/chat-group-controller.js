import { ADMIN_ACCOUNT_TYPE_ID, REPORT_DEFAULT_ITEMS } from '../../constants/index.js';
import * as exceptions from '../../exceptions/index.js';

export default class ChatGroupController {
    constructor({ chatService, loggerService }) {
        this.chatService = chatService;
        this.loggerService = loggerService;
    }

    async handleCreateGroupRoute({ req, res }) {
        if (req.auth.account_type_id !== ADMIN_ACCOUNT_TYPE_ID) {
            throw new exceptions.Forbidden('You cannot access this content.');
        }

        const group = await this.chatService.createGroup({
            userId: req.auth.user_id,
            name: req.body.name,
        });

        return res.status(201).json(group);
    }

    async handleGetGroupsRoute({ req, res }) {
        const response = await this.chatService.getConversations({
            isGroup: true,
            nextPageId: req.query.next_page_id,
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(response);
    }

    async handleGetGroupRoute({ req, res }) {
        const group = await this.chatService.getConversation(req.params.conversationId);

        return res.json(group);
    }

    async handleDeleteGroupRoute({ req, res }) {
        await this.chatService.deleteGroup(req.params.conversationId);

        return res.status(204).json();
    }

    async handleJoinGroupRoute({ req, res }) {
        const room = await this.chatService.getConversation(req.params.conversationId);

        if (!room.isGroup) {
            throw new exceptions.Forbidden('You cannot access this content.');
        }

        if (req.auth.user_id !== req.params.participantId) {
            throw new exceptions.Forbidden('You are not allowed to make this action.');
        }

        await this.chatService.joinGroup(req.params.conversationId, req.params.participantId);

        return res.status(204).json();
    }

    async handleKickGroupParticipantRoute({ req, res }) {
        const room = await this.chatService.getConversation(req.params.conversationId);

        if (!room.isGroup) {
            throw new exceptions.Forbidden('You cannot access this content.');
        }

        if (req.auth.user_id === req.params.participantId) {
            throw new exceptions.Forbidden('You are not allowed to make this action.');
        }

        if (Object.keys(room.participants).length <= 1) {
            throw new exceptions.Conflict('You cannot kick the last participant.');
        }

        await this.chatService.kickGroupParticipant(req.params.conversationId, req.params.participantId);

        return res.status(204).json();
    }

    async handlePostGroupMessageRoute({ req, res }) {
        const group = await this.chatService.postMessage({
            userId: req.auth.user_id,
            conversationId: req.params.conversationId,
            message: req.body.message,
        });

        return res.status(201).json(group);
    }

    async handleGetMessagesRoute({ req, res }) {
        const room = await this.chatService.getConversation(req.params.conversationId);

        if (
            req.auth.account_type_id !== ADMIN_ACCOUNT_TYPE_ID &&
            room.isGroup &&
            !Object.keys(room.participants).includes(String(req.auth.user_id))
        ) {
            throw new exceptions.Forbidden('You cannot access this content.');
        }

        const response = await this.chatService.getMessages({
            conversationId: req.params.conversationId,
            nextPageId: req.query.next_page_id,
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(response);
    }

    async handleDeleteGroupMessageRoute({ req, res }) {
        await this.chatService.deleteGroupMessage(req.params.conversationId, req.params.messageId);

        return res.status(204).json();
    }
}
