import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/auth/index.js';

export default ({ paymentController, userService, password, authService, verifyAuth }) => {
    const router = express.Router();

    router.post('/cards', paymentController.handleSetupCardRoute.bind(paymentController));

    return router;
};
