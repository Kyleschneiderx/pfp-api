import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/educations/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyUser, verifyPremiumUser, educationController, educationService }) => {
    const router = express.Router();

    router.get('/', [validateInput(validations.getEducationsValidation())], educationController.handleGetEducationsRoute.bind(educationController));

    router.get(
        '/favorites',
        [validateInput(validations.getFavoriteEducationsValidation()), verifyUser, verifyPremiumUser],
        educationController.handleGetFavoriteEducationsRoute.bind(educationController),
    );

    router.post(
        '/:id/favorite',
        [validateInput([validations.updateFavoriteEducationValidation({ educationService, isFavorite: true })]), verifyUser, verifyPremiumUser],
        educationController.handleAddFavoriteEducationRoute.bind(educationController),
    );

    router.delete(
        '/:id/favorite',
        [validateInput([validations.updateFavoriteEducationValidation({ educationService, isUnfavorite: true })]), verifyUser, verifyPremiumUser],
        educationController.handleRemoveFavoriteEducationRoute.bind(educationController),
    );

    router.get(
        '/:id',
        [validateInput([commonValidations.educationIdValidation({ educationService })])],
        educationController.handleGetEducationRoute.bind(educationController),
    );

    return router;
};
