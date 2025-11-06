import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/notifications/index.js';

export default ({ notificationController }) => {
    const router = express.Router();

    router.post(
        '/push-notifications',
        validateInput(validations.sendPushNotificationValidation()),
        notificationController.handleSendPushNotificationRoute.bind(notificationController),
    );

    return router;
};
