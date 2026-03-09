import express from 'express';
import * as validations from '../../middlewares/validations/auth/index.js';

export default ({ authController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(authController);

    router.post('/login/user', resolver.validate(validations.loginValidation({ isAdmin: false, ...container })).resolve('handleLoginRoute'));

    return router;
};
