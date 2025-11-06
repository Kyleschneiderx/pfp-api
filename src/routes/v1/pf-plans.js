import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/pf-plans/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyUser, verifyPremiumUser, pfPlanController, pfPlanService, exerciseService, educationService }) => {
    const router = express.Router();

    router.get('/recommend', [validateInput(validations.getPfPlansValidation())], pfPlanController.handleGetPfPlansRoute.bind(pfPlanController));

    router.get('/', [validateInput(validations.getPfPlansValidation())], pfPlanController.handleGetPfPlansRoute.bind(pfPlanController));

    router.get(
        '/favorites',
        [validateInput(validations.getFavoritePfPlansValidation()), verifyUser, verifyPremiumUser],
        pfPlanController.handleGetFavoritePfPlansRoute.bind(pfPlanController),
    );

    router.post(
        '/:id/favorite',
        [validateInput([validations.updateFavoritePfPlanValidation({ pfPlanService, isFavorite: true })]), verifyUser, verifyPremiumUser],
        pfPlanController.handleAddFavoritePfPlanRoute.bind(pfPlanController),
    );

    router.delete(
        '/:id/favorite',
        [validateInput([validations.updateFavoritePfPlanValidation({ pfPlanService, isUnfavorite: true })]), verifyUser, verifyPremiumUser],
        pfPlanController.handleRemoveFavoritePfPlanRoute.bind(pfPlanController),
    );

    router.put(
        '/:id/select',
        [validateInput(validations.selectPfPlanValidation({ pfPlanService })), verifyUser, verifyPremiumUser],
        pfPlanController.handleSelectPfPlanRoute.bind(pfPlanController),
    );

    router.delete(
        '/:id/deselect',
        [validateInput(validations.deselectPfPlanValidation({ pfPlanService })), verifyUser, verifyPremiumUser],
        pfPlanController.handleDeselectPfPlanRoute.bind(pfPlanController),
    );

    router.put(
        '/:id/progress',
        [validateInput(validations.updatePfPlanProgressValidation({ pfPlanService, educationService, exerciseService })), verifyUser],
        pfPlanController.handleUpdatePfPlanProgressRoute.bind(pfPlanController),
    );

    router.get(
        '/:id',
        [validateInput([commonValidations.pfPlanIdValidation({ pfPlanService })])],
        pfPlanController.handleGetPfPlanRoute.bind(pfPlanController),
    );

    return router;
};
