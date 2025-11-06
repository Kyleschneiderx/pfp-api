import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/selections/index.js';
import resolveRoute from '../../middlewares/resolve-route.js';

export default ({ selectionControllerAdmin, selectionService, miscellaneousService, resourceResolver }) => {
    const router = express.Router();

    router.get('/', selectionControllerAdmin.handleSelectionsRoute.bind(selectionControllerAdmin));

    router.post(
        '/exercise-categories',
        validateInput(validations.exerciseCategoryValidation({ selectionService })),
        selectionControllerAdmin.handleCreateExerciseCategoryRoute.bind(selectionControllerAdmin),
    );

    router.put(
        '/exercise-categories/:id',
        validateInput(validations.exerciseCategoryValidation({ selectionService, isUpdate: true })),
        selectionControllerAdmin.handleUpdateExerciseCategoryRoute.bind(selectionControllerAdmin),
    );

    router.delete(
        '/exercise-categories/:id',
        validateInput(validations.exerciseCategoryValidation({ selectionService, isDelete: true })),
        selectionControllerAdmin.handleRemoveExerciseCategoryRoute.bind(selectionControllerAdmin),
    );

    router.post(
        '/content-categories',
        validateInput(validations.contentCategoryValidation({ selectionService, miscellaneousService })),
        selectionControllerAdmin.handleCreateContentCategoryRoute.bind(selectionControllerAdmin),
    );

    router.put(
        '/content-categories/:id',
        validateInput(validations.contentCategoryValidation({ selectionService, miscellaneousService, isUpdate: true })),
        selectionControllerAdmin.handleUpdateContentCategoryRoute.bind(selectionControllerAdmin),
    );

    router.delete(
        '/content-categories/:id',
        validateInput(validations.contentCategoryValidation({ selectionService, miscellaneousService, isDelete: true })),
        selectionControllerAdmin.handleRemoveContentCategoryRoute.bind(selectionControllerAdmin),
    );

    router.get(
        '/roles/:role/permissions',
        // validateInput(validations.exerciseCategoryValidation({ selectionService, isUpdate: true })),

        resolveRoute(resourceResolver, selectionControllerAdmin.handleGetRolePermissionsRoute.bind(selectionControllerAdmin)),
    );

    router.put(
        '/roles/:role/permissions/:permission',
        resolveRoute(resourceResolver, selectionControllerAdmin.handleUpdateRolePermissionRoute.bind(selectionControllerAdmin), 'permission'),
    );

    return router;
};
