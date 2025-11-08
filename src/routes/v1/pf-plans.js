import express from 'express';
import * as validations from '../../middlewares/validations/pf-plans/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyPremiumUser, pfPlanController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(pfPlanController);

    router.get('/recommend', resolver.validate(validations.getPfPlansValidation()).resolve('handleGetPfPlansRoute'));

    router.get('/', resolver.validate(validations.getPfPlansValidation()).resolve('handleGetPfPlansRoute'));

    router.get(
        '/favorites',
        resolver.middleware(verifyPremiumUser).validate(validations.getFavoritePfPlansValidation()).resolve('handleGetFavoritePfPlansRoute'),
    );

    router.post(
        '/:id/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoritePfPlanValidation({ ...container, isFavorite: true }))
            .resolve('handleAddFavoritePfPlanRoute'),
    );

    router.delete(
        '/:id/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoritePfPlanValidation({ ...container, isUnfavorite: true }))
            .resolve('handleRemoveFavoritePfPlanRoute'),
    );

    router.put(
        '/:id/select',
        resolver.middleware(verifyPremiumUser).validate(validations.selectPfPlanValidation(container)).resolve('handleSelectPfPlanRoute'),
    );

    router.delete(
        '/:id/deselect',
        resolver.middleware(verifyPremiumUser).validate(validations.deselectPfPlanValidation(container)).resolve('handleDeselectPfPlanRoute'),
    );

    router.put('/:id/progress', resolver.validate(validations.updatePfPlanProgressValidation(container)).resolve('handleUpdatePfPlanProgressRoute'));

    router.get('/:id', resolver.validate(commonValidations.pfPlanIdValidation(container)).resolve('handleGetPfPlanRoute'));

    return router;
};
