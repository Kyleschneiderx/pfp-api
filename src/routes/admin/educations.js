import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/educations/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';
import resolveRoute from '../../middlewares/resolve-route.js';

export default ({ educationControllerAdmin, educationService, selectionService, file, pfPlanService, resourceResolver }) => {
    const router = express.Router();

    router.get(
        '/',
        [validateInput(commonValidations.paginationValidation())],
        resolveRoute(resourceResolver, educationControllerAdmin.handleGetEducationsRoute.bind(educationControllerAdmin)),
    );

    router.get(
        '/:education',
        resolveRoute(resourceResolver, educationControllerAdmin.handleGetEducationRoute.bind(educationControllerAdmin), 'education'),
    );

    router.post(
        '/',
        validateInput(validations.createEducationValidation({ educationService, selectionService, file, pfPlanService })),
        resolveRoute(resourceResolver, educationControllerAdmin.handleCreateEducationRoute.bind(educationControllerAdmin)),
    );

    router.put(
        '/:education',
        validateInput(validations.updateEducationValidation({ educationService, selectionService, file, pfPlanService })),
        resolveRoute(resourceResolver, educationControllerAdmin.handleUpdateEducationRoute.bind(educationControllerAdmin), 'education'),
    );

    router.delete(
        '/:education',
        resolveRoute(resourceResolver, educationControllerAdmin.handleRemoveEducationRoute.bind(educationControllerAdmin), 'education'),
    );

    return router;
};
