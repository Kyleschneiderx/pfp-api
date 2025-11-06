import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/auth/index.js';
import resolveRoute from '../../middlewares/resolve-route.js';

export default ({ authControllerAdmin, userService, password, authService, verifyAuth, resourceResolver }) => {
    const router = express.Router();

    router.post(
        '/login',
        validateInput(validations.loginValidation({ userService: userService, password: password, isAdmin: true, authService: authService })),
        resolveRoute(resourceResolver, authControllerAdmin.handleLoginRoute.bind(authControllerAdmin)),
    );

    router.use(verifyAuth);

    router.get('/profile', resolveRoute(resourceResolver, authControllerAdmin.handleGetProfileRoute.bind(authControllerAdmin)));

    router.get('/refresh', authControllerAdmin.handleRefreshTokenRoute.bind(authControllerAdmin));

    return router;
};
