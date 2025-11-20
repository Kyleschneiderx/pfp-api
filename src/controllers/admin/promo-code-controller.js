import PromoCodeResource from '../../resources/promo-code-resource.js';

export default class PromoCodeController {
    constructor({ promoCodeService, loggerService }) {
        this.promoCodeService = promoCodeService;
        this.loggerService = loggerService;
    }

    async handleCreatePromoCodeRoute({ req, res }) {
        const promoCode = await this.promoCodeService.create({
            ...req.body,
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

    async handleRemovePromoCodeRoute({ res, promoCode }) {
        await promoCode.destroy();

        return res.json({ msg: 'Successfully removed promo code.' });
    }

    async handleUpdatePromoCodeRoute({ req, res, promoCode }) {
        promoCode = await this.promoCodeService.update(promoCode, req.body);

        return res.json(new PromoCodeResource(promoCode));
    }
}
