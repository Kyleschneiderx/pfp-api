import express from 'express';
import * as validations from '../../middlewares/validations/user-tools/index.js';

export default ({ userToolsControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(userToolsControllerAdmin);

    router.get('/', resolver.validate(validations.getUserToolsValidation(container)).resolve('handleGetUserToolsRoute'));

    router.put('/', resolver.validate(validations.upsertAdminUserToolsValidation(container)).resolve('handleUpdateUserToolsRoute'));

    return router;
};
