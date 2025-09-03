import { REPORT_DEFAULT_ITEMS } from '../constants/index.js';

export default class ChatAiController {
    constructor({ chatAiService, loggerService }) {
        this.chatAiService = chatAiService;
        this.loggerService = loggerService;
    }

    async handlePostMessage(req, res) {
        const response = await this.chatAiService.postMessageToAiCoach({
            userId: req.auth.user_id,
            message: req.body.message,
        });

        return res.status(201).json({
            data: response,
            ...response,
        });
    }

    async handleGetMessages(req, res) {
        const response = await this.chatAiService.getAiCoachMessages({
            userId: req.auth.user_id,
            nextPageId: req.query.next_page_id,
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(response);
    }

    async handleDeleteConversation(req, res) {
        const response = await this.chatAiService.deleteAiCoachConversation(req.params.id);

        return res.status(204).send('');
    }
}
