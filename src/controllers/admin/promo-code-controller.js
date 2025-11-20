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

    async handleGetPromoCodeRoute({ res, practice }) {
        return res.json(new PromoCodeResource(practice));
    }

    async handleRemovePromoCodeRoute({ res, practice }) {
        await practice.destroy();

        return res.json({ msg: 'Successfully removed practice.' });
    }

    async handleUpdatePromoCodeRoute({ req, res, practice }) {
        try {
            req.body.license = JSON.parse(req.body.license);
        } catch (e) {
            /** empty */
        }

        practice = await this.promoCodeService.update(practice, {
            ...req.body,
            ...req.files,
        });

        return res.json(new PromoCodeResource(practice));
    }
}
