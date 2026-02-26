import { REPORT_DEFAULT_PAGE, REPORT_DEFAULT_ITEMS } from '../constants/index.js';

export default class NotificationController {
    constructor({ notificationService }) {
        this.notificationService = notificationService;
    }

    async handleGetNotificationsRoute({ req, res }) {
        return res.json(
            await this.notificationService.getNotifications({
                userId: req.auth.user_id,
                sort: req.query.sort,
                page: req.query.page ?? REPORT_DEFAULT_PAGE,
                pageItems: req.query.page_items ?? REPORT_DEFAULT_ITEMS,
            }),
        );
    }

    async handleRemoveNotificationsRoute({ req, res }) {
        await this.notificationService.removeUserNotifications(req.auth.user_id);

        return res.json({ msg: 'Notifications successfully removed' });
    }

    async handleRemoveNotificationRoute({ res, notification }) {
        await notification.destroy();

        return res.json({ msg: 'Notification successfully removed' });
    }

    async handleUpdateNotificationSettingsRoute({ req, res }) {
        return res.json(
            await this.notificationService.updateUserNotificationSettings(req.auth.user_id, {
                isEnable: req.body.is_enable,
                device_token: req.body.device_token,
                time: req.body.time,
                timezone: req.body.timezone,
            }),
        );
    }

    async handleGetNotificationSettingsRoute({ req, res }) {
        return res.json(await this.notificationService.getUserNotificationSettings(req.auth.user_id));
    }

    async handleSendPushNotificationRoute({ req, res }) {
        await this.notificationService.sendPushNotification([
            {
                title: req.body.title,
                description: req.body.description,
            },
        ]);

        return res.json({ msg: 'Notification successfully sent thru push notification.' });
    }
}
