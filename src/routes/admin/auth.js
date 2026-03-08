import express from 'express';
import * as validations from '../../middlewares/validations/auth/index.js';
import { rateLimitLogin } from '../../middlewares/index.js';

export default ({ authControllerAdmin, routeResolver, verifyAuth, verifyAdmin, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(authControllerAdmin);

    router.post(
        '/login',
        rateLimitLogin,
        resolver.validate(validations.adminLoginValidation(container)).resolve('handleLoginRoute'),
    );

    router.use(verifyAuth);

    router.use(verifyAdmin);

    router.get('/profile', resolver.resolve('handleGetProfileRoute'));

    router.get('/refresh', resolver.resolve('handleRefreshTokenRoute'));

    return router;
};
