export default class CalendarConnectionController {
    constructor({ calendarConnectionService }) {
        this.calendarConnectionService = calendarConnectionService;
    }

    async handleGetConnectionStatusRoute({ req, res, next }) {
        try {
            const userId = req.auth.user_id;
            const connectionStatus = await this.calendarConnectionService.getConnectionStatus(userId);

            return res.json(connectionStatus);
        } catch (error) {
            next(error);
        }
    }

    async handleInitiateGoogleAuthRoute({ req, res, next }) {
        try {
            const userId = req.auth.user_id;
            const authUrl = await this.calendarConnectionService.initiateGoogleAuth(userId);

            return res.json({ auth_url: authUrl });
        } catch (error) {
            next(error);
        }
    }

    async handleGoogleAuthCallbackRoute({ req, res, next }) {
        try {
            const { code, state } = req.query;
            const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
            const userId = stateData.user_id;

            await this.calendarConnectionService.handleGoogleCallback(userId, code);

            const webUrl = process.env.WEB_URL || process.env.APP_URL || '';

            return res.redirect(`${webUrl}/profile?calendar_connected=true`);
        } catch (error) {
            const webUrl = process.env.WEB_URL || process.env.APP_URL || '';
            return res.redirect(`${webUrl}/profile?calendar_error=true`);
        }
    }

    async handleDisconnectGoogleCalendarRoute({ req, res, next }) {
        try {
            const userId = req.auth.user_id;

            await this.calendarConnectionService.disconnectCalendar(userId, 'google');

            return res.json({ msg: 'Calendar disconnected successfully.' });
        } catch (error) {
            next(error);
        }
    }

    async handleSyncMeetingsRoute({ req, res, next }) {
        try {
            const userId = req.auth.user_id;
            const result = await this.calendarConnectionService.syncMeetingsToGoogleCalendar(userId);

            return res.json(result);
        } catch (error) {
            next(error);
        }
    }

    async handleUnsyncMeetingsRoute({ req, res, next }) {
        try {
            const userId = req.auth.user_id;
            const result = await this.calendarConnectionService.unsyncMeetingsToGoogleCalendar(userId);

            return res.json(result);
        } catch (error) {
            next(error);
        }
    }
}
