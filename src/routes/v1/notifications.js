import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/notifications/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ notificationController, verifyUser, verifyAdmin }) => {
    const router = express.Router();

    router.get(
        '/',
        [validateInput(commonValidations.paginationValidation()), verifyUser],
        notificationController.handleGetNotificationsRoute.bind(notificationController),
    );

    router.delete('/', [verifyUser], notificationController.handleRemoveNotificationRoute.bind(notificationController));

    router.put(
        '/settings',
        [validateInput(validations.updateNotificationSettingsValidation()), verifyUser],
        notificationController.handleUpdateNotificationSettingsRoute.bind(notificationController),
    );

    router.get('/settings', [verifyUser], notificationController.handleGetNotificationSettingsRoute.bind(notificationController));

    router.use(verifyAdmin);

    router.post(
        '/push-notifications',
        validateInput(validations.sendPushNotificationValidation()),
        notificationController.handleSendPushNotificationRoute.bind(notificationController),
    );

    return router;
};
