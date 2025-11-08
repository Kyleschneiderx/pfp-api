import express from 'express';
import * as validations from '../../middlewares/validations/notifications/index.js';

export default ({ notificationController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(notificationController);

    router.post('/push-notifications', resolver.validate(validations.sendPushNotificationValidation()).resolve('handleSendPushNotificationRoute'));

    return router;
};
