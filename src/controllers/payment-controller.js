import { SYSTEM_AUDITS } from '../constants/index.js';

export default class PaymentController {
    constructor({ authService, userService, stripe, loggerService, paymentService }) {
        this.userService = userService;
        this.paymentService = paymentService;
        this.stripe = stripe;
    }

    async handleGetCardsRoute(req, res) {
        const cards = await this.paymentService.getCards(req.auth.user_id);

        return res.json(cards);
    }

    async handleSetupCardRoute(req, res) {
        const setup = await this.paymentService.initiateSetupCard(req.auth.user_id);

        return res.json(setup);
    }

    async handleGetDefaultCardRoute(req, res) {
        const card = await this.paymentService.getDefaultSavedCard(req.auth.user_id);

        return res.json(card);
    }

    async handleUpdateDefaultCardRoute(req, res) {
        const card = await this.paymentService.updateDefaultSavedCard(req.auth.user_id, req.body.payment_method_id);

        return res.json(card);
    }

    async handleGetVisitPricesRoute(req, res) {
        const prices = await this.paymentService.getVisitPrices();

        return res.json(prices);
    }
}
