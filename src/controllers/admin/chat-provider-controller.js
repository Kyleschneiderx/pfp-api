import { ADMIN_ACCOUNT_TYPE_ID, REPORT_DEFAULT_ITEMS } from '../../constants/index.js';

export default class ChatProviderController {
    constructor({ chatService, loggerService }) {
        this.chatService = chatService;
        this.loggerService = loggerService;
    }

    async handlePostMessageRoute({ req, res }) {
        const group = await this.chatService.postMessage({
            userId: req.auth.user_id,
            conversationId: req.params.conversationId,
            message: req.body.message,
        });

        return res.status(201).json(group);
    }

    async handleGetConversationsRoute({ req, res }) {
        const conversations = await this.chatService.getConversations({
            userId: req.auth.account_type_id !== ADMIN_ACCOUNT_TYPE_ID ? req.auth.user_id : null,
            isGroup: false,
            nextPageId: req.query.next_page_id,
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(conversations);
    }

    async handleGetConversationRoute({ req, res }) {
        const conversation = await this.chatService.getConversation(req.params.conversationId);

        return res.json(conversation);
    }

    async handleGetMessagesRoute({ req, res }) {
        const messages = await this.chatService.getMessages({
            conversationId: req.params.conversationId,
            nextPageId: req.query.next_page_id,
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(messages);
    }
}
