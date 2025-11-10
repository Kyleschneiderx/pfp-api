import express from 'express';
import * as commonValidations from '../../middlewares/validations/common/index.js';
import * as validations from '../../middlewares/validations/verifications/index.js';

export default ({ verificationController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(verificationController);

    router.post('/otp/verify', resolver.validate(commonValidations.oneTimePinValidation(container)).resolve('handleVerifyOtp'));

    router.post('/otp', resolver.validate(commonValidations.emailValidation()).resolve('handleSendOtpRoute'));

    router.get('/exist/email/:email', resolver.validate(validations.emailExistValidation(container)).resolve('handleVerifyEmailExist'));

    router.get('/exist/sso/:token', resolver.validate(validations.ssoExistValidation(container)).resolve('handleVerifySsoExist'));

    return router;
};
