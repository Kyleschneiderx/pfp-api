import express from 'express';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verificationController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(verificationController);

    router.post('/token', resolver.validate(commonValidations.tokenValidation(container)).resolve('handleVerifyTokenRoute'));

    return router;
};
