import express from 'express';
import * as validations from '../../middlewares/validations/selections/index.js';

export default ({ selectionControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(selectionControllerAdmin);

    router.get('/', resolver.resolve('handleSelectionsRoute'));

    router.post(
        '/exercise-categories',
        resolver.validate(validations.exerciseCategoryValidation(container)).resolve('handleCreateExerciseCategoryRoute'),
    );

    router.put(
        '/exercise-categories/:exerciseCategory',
        resolver.validate(validations.exerciseCategoryValidation(container)).resolve('handleUpdateExerciseCategoryRoute'),
    );

    router.delete('/exercise-categories/:exerciseCategory', resolver.resolve('handleRemoveExerciseCategoryRoute'));

    router.post(
        '/content-categories',
        resolver.validate(validations.contentCategoryValidation(container)).resolve('handleCreateContentCategoryRoute'),
    );

    router.put(
        '/content-categories/:contentCategory',
        resolver.validate(validations.contentCategoryValidation(container)).resolve('handleUpdateContentCategoryRoute'),
    );

    router.delete('/content-categories/:contentCategory', resolver.resolve('handleRemoveContentCategoryRoute'));

    router.get('/roles/:role/permissions', resolver.resolve('handleGetRolePermissionsRoute'));

    router.put('/roles/:role/permissions/:permission', resolver.resolve('handleUpdateRolePermissionRoute'));

    return router;
};
