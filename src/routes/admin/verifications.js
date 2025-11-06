import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verificationController, authService }) => {
    const router = express.Router();

    router.post(
        '/token',
        validateInput([commonValidations.tokenValidation({ authService })]),
        verificationController.handleVerifyTokenRoute.bind(verificationController),
    );

    return router;
};
