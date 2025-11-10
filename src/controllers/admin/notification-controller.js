export default class NotificationController {
    constructor({ notificationService }) {
        this.notificationService = notificationService;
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
