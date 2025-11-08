import express from 'express';
import * as validations from '../../middlewares/validations/forgot-password/index.js';

export default ({ forgotPasswordController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(forgotPasswordController);

    router.post('/admin', resolver.validate(validations.sendForgotPasswordValidation(container)).resolve('handleForgotPasswordWebRoute'));

    router.post('/reset', resolver.validate(validations.resetPasswordValidation(container)).resolve('handleResetPasswordRoute'));

    return router;
};
