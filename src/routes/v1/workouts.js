import express from 'express';
import * as validations from '../../middlewares/validations/workouts/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ workoutController, routeResolver, verifyPremiumUser, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(workoutController);

    router.get('/', resolver.validate(validations.getWorkoutsValidation()).resolve('handleGetWorkoutsRoute'));

    router.get(
        '/favorites',
        resolver.middleware(verifyPremiumUser).validate(validations.getFavoriteWorkoutsValidation()).resolve('handleGetFavoriteWorkoutsRoute'),
    );

    router.get('/:id', resolver.validate(commonValidations.workoutIdValidation(container)).resolve('handleGetWorkoutRoute'));

    router.post(
        '/:id/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoriteWorkoutValidation({ ...container, isFavorite: true }))
            .resolve('updateFavoriteWorkoutValidation'),
    );

    router.delete(
        '/:id/favorite',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.updateFavoriteWorkoutValidation({ ...container, isUnfavorite: true }))
            .resolve('handleRemoveFavoriteWorkoutRoute'),
    );

    return router;
};
