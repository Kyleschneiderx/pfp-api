import express from 'express';
import * as validations from '../../middlewares/validations/workouts/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ workoutControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(workoutControllerAdmin);

    router.get(
        '/',
        resolver.validate([...validations.getWorkoutsValidation(), ...commonValidations.isOwnFilterValidation()]).resolve('handleGetWorkoutsRoute'),
    );

    router.get('/:workout', resolver.resolve('handleGetWorkoutRoute'));

    router.post('/', resolver.validate(validations.createWorkoutValidation(container)).resolve('handleCreateWorkoutRoute'));

    router.put('/:workout', resolver.validate(validations.updateWorkoutValidation(container)).resolve('handleUpdateWorkoutRoute'));

    router.delete('/:workout', resolver.validate(validations.removeWorkoutValidation(container)).resolve('handleRemoveWorkoutRoute'));

    return router;
};
