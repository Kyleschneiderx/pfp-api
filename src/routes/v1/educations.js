import express from 'express';
import * as validations from '../../middlewares/validations/educations/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyPremiumUser, educationController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(educationController);

    router.get('/', resolver.validate(validations.getEducationsValidation()).resolve('handleGetEducationsRoute'));

    router.get(
        '/favorites',
        resolver.middleware(verifyPremiumUser).validate(validations.getFavoriteEducationsValidation()).resolve('handleGetFavoriteEducationsRoute'),
    );

    router.post(
        '/:id/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoriteEducationValidation({ ...container, isFavorite: true }))
            .resolve('handleAddFavoriteEducationRoute'),
    );

    router.delete(
        '/:id/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoriteEducationValidation({ ...container, isUnfavorite: true }))
            .resolve('handleRemoveFavoriteEducationRoute'),
    );

    router.get('/:id', resolver.validate(commonValidations.educationIdValidation({ ...container })).resolve('handleGetEducationRoute'));

    return router;
};
