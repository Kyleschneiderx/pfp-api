import { SYSTEM_AUDITS } from '../../constants/index.js';
import PromoCodeResource from '../../resources/promo-code-resource.js';

const PROMO_CODE_AUDIT_KEYS = ['id', 'code', 'times_to_claim', 'voucher_to_generate', 'percent_off', 'expires_at', 'is_user_upgradable'];

export default class PromoCodeController {
    constructor({ promoCodeService, loggerService }) {
        this.promoCodeService = promoCodeService;
        this.loggerService = loggerService;
    }

    async handleCreatePromoCodeRoute({ req, res }) {
        const promoCode = await this.promoCodeService.create({
            ...req.body,
        });

        const plain = promoCode.get({ plain: true });
        const changes = PROMO_CODE_AUDIT_KEYS.reduce((acc, k) => {
            acc[k] = plain[k];
            return acc;
        }, {});
        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_PROMO_CODE, {
            resource_id: promoCode.id,
            resource_type: promoCode.constructor.getTableName(),
            changes,
        });

        return res.status(201).json(new PromoCodeResource(promoCode));
    }

    async handleGetPromoCodesRoute({ req, res }) {
        const list = await this.promoCodeService.list({
            ...req.query,
        });

        const { data, ...metadata } = list;

        return res.json({
            data: PromoCodeResource.collection(data),
            ...metadata,
        });
    }

    async handleGetPromoCodeRoute({ res, promoCode }) {
        return res.json(new PromoCodeResource(promoCode));
    }

    async handleRemovePromoCodeRoute({ req, res, promoCode }) {
        const plain = promoCode.get({ plain: true });
        const snapshot = PROMO_CODE_AUDIT_KEYS.reduce((acc, k) => {
            acc[k] = plain[k];
            return acc;
        }, {});
        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_PROMO_CODE, {
            resource_id: promoCode.id,
            resource_type: promoCode.constructor.getTableName(),
            changes: snapshot,
        });
        await promoCode.destroy();

        return res.json({ msg: 'Successfully removed promo code.' });
    }

    async handleUpdatePromoCodeRoute({ req, res, promoCode }) {
        promoCode = await this.promoCodeService.update(promoCode, req.body);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_PROMO_CODE, {
            resource_id: promoCode.id,
            resource_type: promoCode.constructor.getTableName(),
            changes: req.body,
        });

        return res.json(new PromoCodeResource(promoCode));
    }
}
