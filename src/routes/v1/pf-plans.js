import express from 'express';
import * as validations from '../../middlewares/validations/pf-plans/index.js';

export default ({ verifyAuth, verifyPremiumUser, pfPlanController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(pfPlanController);

    router.get('/categories', resolver.resolve('handleGetPfPlanCategoriesRoute'));

    router.use(verifyAuth);

    router.get('/recommend', resolver.validate(validations.getPfPlansValidation()).resolve('handleGetPfPlansRoute'));

    router.get('/', resolver.validate(validations.getPfPlansValidation()).resolve('handleGetPfPlansRoute'));

    router.get(
        '/favorites',
        resolver.middleware(verifyPremiumUser).validate(validations.getFavoritePfPlansValidation()).resolve('handleGetFavoritePfPlansRoute'),
    );

    router.post(
        '/:pfPlan/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoritePfPlanValidation({ ...container, isFavorite: true }))
            .resolve('handleAddFavoritePfPlanRoute'),
    );

    router.delete(
        '/:pfPlan/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoritePfPlanValidation({ ...container, isUnfavorite: true }))
            .resolve('handleRemoveFavoritePfPlanRoute'),
    );

    router.put(
        '/:pfPlan/select',
        resolver.middleware(verifyPremiumUser).validate(validations.selectPfPlanValidation(container)).resolve('handleSelectPfPlanRoute'),
    );

    router.delete(
        '/:pfPlan/deselect',
        resolver.middleware(verifyPremiumUser).validate(validations.deselectPfPlanValidation(container)).resolve('handleDeselectPfPlanRoute'),
    );

    router.put(
        '/:pfPlan/progress',
        resolver.validate(validations.updatePfPlanProgressValidation(container)).resolve('handleUpdatePfPlanProgressRoute'),
    );

    router.get('/:pfPlan', resolver.resolve('handleGetPfPlanRoute'));

    return router;
};
