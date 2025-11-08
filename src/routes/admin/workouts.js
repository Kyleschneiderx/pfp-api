import express from 'express';
import * as validations from '../../middlewares/validations/workouts/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ workoutController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(workoutController);

    router.get('/', resolver.validate(validations.getWorkoutsValidation()).resolve('handleGetWorkoutsRoute'));

    router.get('/:id', resolver.validate(commonValidations.workoutIdValidation(container)).resolve('handleGetWorkoutRoute'));

    router.post('/', resolver.validate(validations.createWorkoutValidation(container)).resolve('handleCreateWorkoutRoute'));

    router.put('/:id', resolver.validate(validations.updateWorkoutValidation(container)).resolve('handleUpdateWorkoutRoute'));

    router.delete('/:id', resolver.validate(validations.removeWorkoutValidation(container)).resolve('handleRemoveWorkoutRoute'));

    return router;
};
