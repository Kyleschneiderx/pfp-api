import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/workouts/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyUser, verifyPremiumUser, workoutController, workoutService }) => {
    const router = express.Router();

    router.get('/', [validateInput(validations.getWorkoutsValidation())], workoutController.handleGetWorkoutsRoute.bind(workoutController));

    router.get(
        '/favorites',
        [validateInput(validations.getFavoriteWorkoutsValidation()), verifyUser, verifyPremiumUser],
        workoutController.handleGetFavoriteWorkoutsRoute.bind(workoutController),
    );

    router.get(
        '/:id',
        [validateInput([commonValidations.workoutIdValidation({ workoutService })])],
        workoutController.handleGetWorkoutRoute.bind(workoutController),
    );

    router.post(
        '/:id/favorite',
        [validateInput([validations.updateFavoriteWorkoutValidation({ workoutService, isFavorite: true })]), verifyUser, verifyPremiumUser],
        workoutController.handleAddFavoriteWorkoutRoute.bind(workoutController),
    );

    router.delete(
        '/:id/favorite',
        [validateInput([validations.updateFavoriteWorkoutValidation({ workoutService, isUnfavorite: true })]), verifyUser, verifyPremiumUser],
        workoutController.handleRemoveFavoriteWorkoutRoute.bind(workoutController),
    );

    return router;
};
