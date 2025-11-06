import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/exercises/index.js';
import resolveRoute from '../../middlewares/resolve-route.js';

export default ({ exerciseControllerAdmin, exerciseService, selectionService, file, resourceResolver }) => {
    const router = express.Router();

    router.post(
        '/',
        validateInput(validations.createExerciseValidation({ exerciseService, file, selectionService })),
        resolveRoute(resourceResolver, exerciseControllerAdmin.handleCreateExerciseRoute.bind(exerciseControllerAdmin)),
    );

    router.get(
        '/',
        validateInput(validations.getExercisesValidation()),
        resolveRoute(resourceResolver, exerciseControllerAdmin.handleGetExercisesRoute.bind(exerciseControllerAdmin)),
    );

    router.get(
        '/:exercise',
        resolveRoute(resourceResolver, exerciseControllerAdmin.handleGetExerciseRoute.bind(exerciseControllerAdmin), 'exercise'),
    );

    router.get(
        '/:exercise/videos/download',
        resolveRoute(resourceResolver, exerciseControllerAdmin.handleDownloadExerciseVideoRoute.bind(exerciseControllerAdmin), 'exercise'),
    );

    router.delete(
        '/:exercise',
        resolveRoute(resourceResolver, exerciseControllerAdmin.handleRemoveExerciseRoute.bind(exerciseControllerAdmin), 'exercise'),
    );

    router.put(
        '/:exercise',
        validateInput(validations.updateExerciseValidation({ exerciseService, file, selectionService })),
        resolveRoute(resourceResolver, exerciseControllerAdmin.handleUpdateExerciseRoute.bind(exerciseControllerAdmin), 'exercise'),
    );

    return router;
};
