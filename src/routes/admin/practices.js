import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/exercises/index.js';
import resolveRoute from '../../middlewares/resolve-route.js';

export default ({ practiceControllerAdmin, practiceService, selectionService, file, resourceResolver }) => {
    const router = express.Router();

    // router.post(
    //     '/',
    //     validateInput(validations.createUserValidation({ userService, file, selectionService })),
    //     userController.handleCreateUserRoute.bind(userController),
    // );

    router.post(
        '/',
        // validateInput(validations.createExerciseValidation({ exerciseService, file, selectionService })),
        resolveRoute(resourceResolver, practiceControllerAdmin.handleCreatePracticeRoute.bind(practiceControllerAdmin)),
    );

    router.get(
        '/',
        validateInput(validations.getExercisesValidation()),
        resolveRoute(resourceResolver, practiceControllerAdmin.handleGetPracticesRoute.bind(practiceControllerAdmin)),
    );

    router.get(
        '/:practice',
        resolveRoute(resourceResolver, practiceControllerAdmin.handleGetPracticeRoute.bind(practiceControllerAdmin), 'practice'),
    );

    router.delete(
        '/:practice',
        resolveRoute(resourceResolver, practiceControllerAdmin.handleRemovePracticeRoute.bind(practiceControllerAdmin), 'practice'),
    );

    router.put(
        '/:practice',
        // validateInput(validations.updateExerciseValidation({ exerciseService, file, selectionService })),
        resolveRoute(resourceResolver, practiceControllerAdmin.handleUpdatePracticeRoute.bind(practiceControllerAdmin), 'practice'),
    );

    return router;
};
