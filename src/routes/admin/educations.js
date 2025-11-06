import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/educations/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ educationController, educationService, selectionService, file, pfPlanService }) => {
    const router = express.Router();

    router.get('/', [validateInput(validations.getEducationsValidation())], educationController.handleGetEducationsRoute.bind(educationController));

    router.get(
        '/:id',
        [validateInput([commonValidations.educationIdValidation({ educationService })])],
        educationController.handleGetEducationRoute.bind(educationController),
    );

    router.post(
        '/',
        validateInput(validations.createEducationValidation({ educationService, selectionService, file, pfPlanService })),
        educationController.handleCreateEducationRoute.bind(educationController),
    );

    router.put(
        '/:id',
        validateInput(validations.updateEducationValidation({ educationService, selectionService, file, pfPlanService })),
        educationController.handleUpdateEducationRoute.bind(educationController),
    );

    router.delete(
        '/:id',
        validateInput(validations.removeEducationValidation({ educationService })),
        educationController.handleRemoveEducationRoute.bind(educationController),
    );

    return router;
};
