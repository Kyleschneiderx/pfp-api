import UserPromoCodeResource from '../resources/user-promo-code-resource.js';

export default class PromoCodeController {
    constructor({ promoCodeService, loggerService }) {
        this.promoCodeService = promoCodeService;
        this.loggerService = loggerService;
    }

    async handleClaimPromoCodeRoute({ req, res }) {
        const vouchers = await this.promoCodeService.claim({
            ...req.body,
            user_id: req.auth.user_id,
        });

        return res.json({ data: UserPromoCodeResource.collection(vouchers) });
    }

    async handleGetPromoCodesRoute({ req, res }) {
        const list = await this.promoCodeService.list({
            ...req.query,
            user_id: req.auth.user_id,
            include: ['promo_code'],
        });

        const { data, ...metadata } = list;

        return res.json({ data: UserPromoCodeResource.collection(data), ...metadata });
    }
}
