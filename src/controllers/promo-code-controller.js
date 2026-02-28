import { SYSTEM_AUDITS } from '../constants/index.js';
import UserPromoCodeResource from '../resources/user-promo-code-resource.js';

export default class PromoCodeController {
    constructor({ promoCodeService, loggerService }) {
        this.promoCodeService = promoCodeService;
        this.loggerService = loggerService;
    }

    async handleClaimPromoCodeRoute({ req, res }) {
        const { vouchers, promoCodeSnapshot } = await this.promoCodeService.claim({
            ...req.body,
            user_id: req.auth.user_id,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CLAIM_PROMO_CODE, {
            promo_code: promoCodeSnapshot,
            vouchers_count: vouchers.length,
        });

        return res.json({
            data: UserPromoCodeResource.collection(vouchers),
            promo_code: promoCodeSnapshot,
        });
    }
}
