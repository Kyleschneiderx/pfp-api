import express from 'express';
import * as validations from '../../middlewares/validations/promo-codes/index.js';
import { paginationValidation } from '../../middlewares/validations/common/index.js';

export default ({ promoCodeControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(promoCodeControllerAdmin);

    router.post('/', resolver.validate(validations.createPromoCodeValidation(container)).resolve('handleCreatePromoCodeRoute'));

    router.get('/', resolver.validate(paginationValidation()).resolve('handleGetPromoCodesRoute'));

    router.get('/:promoCode', resolver.resolve('handleGetPromoCodeRoute'));

    router.delete('/:promoCode', resolver.resolve('handleRemovePromoCodeRoute'));

    router.put('/:promoCode', resolver.validate(validations.updatePromoCodeValidation(container)).resolve('handleUpdatePromoCodeRoute'));

    return router;
};
