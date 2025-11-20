import express from 'express';
import * as validations from '../../middlewares/validations/promo-codes/index.js';

export default ({ promoCodeController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(promoCodeController);

    router.get('/', resolver.resolve('handleGetPromoCodesRoute'));

    router.post('/claim', resolver.validate(validations.claimPromoCodeValidation(container)).resolve('handleClaimPromoCodeRoute'));

    return router;
};
