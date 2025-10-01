import { SYSTEM_AUDITS } from '../constants/index.js';

export default class PaymentController {
    constructor({ authService, userService, stripe, loggerService, paymentService }) {
        this.userService = userService;
        this.paymentService = paymentService;
        this.stripe = stripe;
    }

    async handleSetupCardRoute(req, res) {
        const setup = await this.paymentService.initiateSetupCard(req.auth.user_id);

        return res.json(setup);
    }
}
