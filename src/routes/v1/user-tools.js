import express from 'express';
import * as validations from '../../middlewares/validations/user-tools/index.js';

export default ({ verifyUser, userToolsController, routeResolver, ...container }) => {
    const router = express.Router();

    router.use(verifyUser);

    const resolver = routeResolver.create(userToolsController);

    router.get('/', resolver.resolve('handleGetUserToolsRoute'));

    router.put('/', resolver.validate(validations.upsertUserToolsValidation()).resolve('handleUpdateUserToolsRoute'));

    return router;
};
