export default class PaymentController {
    constructor({ userService, stripe, paymentService }) {
        this.userService = userService;
        this.paymentService = paymentService;
        this.stripe = stripe;
    }

    async handleGetCardsRoute({ req, res }) {
        const cards = await this.paymentService.getCards(req.auth.user_id);

        return res.json(cards);
    }

    async handleSetupCardRoute({ req, res }) {
        const setup = await this.paymentService.initiateSetupCard(req.auth.user_id);

        return res.json(setup);
    }

    async handleGetDefaultCardRoute({ req, res }) {
        const card = await this.paymentService.getDefaultSavedCard(req.auth.user_id);

        return res.json(card);
    }

    async handleUpdateDefaultCardRoute({ req, res }) {
        const card = await this.paymentService.updateDefaultSavedCard(req.auth.user_id, req.body.payment_method_id);

        return res.json(card);
    }

    async handleGetVisitPricesRoute({ req, res }) {
        let isFree = false;

        try {
            isFree = JSON.parse(req.query.is_free);
        } catch (e) {
            /** empty */
        }
        const prices = await this.paymentService.getVisitPrices({ is_free: isFree });

        return res.json(prices);
    }

    async handleCreateCheckoutSessionRoute({ req, res }) {
        const session = await this.paymentService.createCheckoutSession({
            user_id: req.auth.user_id,
            success_url: req.body.success_url,
            cancel_url: req.body.cancel_url,
            product_id: req.body.product_id,
        });

        return res.status(201).json(session);
    }

    async handleGetProductsRoute({ req, res }) {
        const products = await this.paymentService.getProducts();

        return res.json({ data: products });
    }
}
