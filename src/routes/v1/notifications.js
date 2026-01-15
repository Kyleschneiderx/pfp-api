import express from 'express';
import * as validations from '../../middlewares/validations/notifications/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ notificationController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(notificationController);

    router.get('/', resolver.validate(commonValidations.paginationValidation()).resolve('handleGetNotificationsRoute'));

    router.delete('/:notification', resolver.resolve('handleRemoveNotificationRoute'));

    router.delete('/', resolver.resolve('handleRemoveNotificationsRoute'));

    router.put('/settings', resolver.validate(validations.updateNotificationSettingsValidation()).resolve('handleUpdateNotificationSettingsRoute'));

    router.get('/settings', resolver.resolve('handleGetNotificationSettingsRoute'));

    return router;
};
