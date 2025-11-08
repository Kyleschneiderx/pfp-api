import express from 'express';
import * as validations from '../../middlewares/validations/auth/index.js';

export default ({ authControllerAdmin, routeResolver, verifyAuth, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(authControllerAdmin);

    router.post('/login', resolver.validate(validations.loginValidation({ isAdmin: true, ...container })).resolve('handleLoginRoute'));

    router.use(verifyAuth);

    router.get('/profile', resolver.resolve('handleGetProfileRoute'));

    router.get('/refresh', resolver.resolve('handleRefreshTokenRoute'));

    return router;
};
