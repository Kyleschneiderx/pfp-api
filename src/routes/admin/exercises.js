import express from 'express';
import * as validations from '../../middlewares/validations/exercises/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ exerciseControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(exerciseControllerAdmin);

    router.post('/', resolver.validate(validations.createExerciseValidation(container)).resolve('handleCreateExerciseRoute'));

    router.get(
        '/',
        resolver.validate([...validations.getExercisesValidation(), ...commonValidations.isOwnFilterValidation()]).resolve('handleGetExercisesRoute'),
    );

    router.get('/:exercise', resolver.resolve('handleGetExerciseRoute'));

    router.get('/:exercise/videos/download', resolver.resolve('handleDownloadExerciseVideoRoute'));

    router.delete('/:exercise', resolver.validate(validations.removeExerciseValidation(container)).resolve('handleRemoveExerciseRoute'));

    router.put('/:exercise', resolver.validate(validations.updateExerciseValidation(container)).resolve('handleUpdateExerciseRoute'));

    return router;
};
