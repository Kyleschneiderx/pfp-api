import { google } from 'googleapis';

const GOOGLE_CALENDAR_SCOPES = [
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/userinfo.email',
];

/**
 * Google Calendar client for OAuth and calendar operations
 */
class GoogleCalendarClient {
    constructor() {
        this.google = google;
        this.scopes = GOOGLE_CALENDAR_SCOPES;
    }

    /**
     * Get OAuth2 client for Google Calendar
     * @returns {google.auth.OAuth2} OAuth2 client
     */
    getOAuth2Client() {
        return new this.google.auth.OAuth2(
            process.env.GOOGLE_CALENDAR_CLIENT_ID,
            process.env.GOOGLE_CALENDAR_CLIENT_SECRET,
            process.env.GOOGLE_CALENDAR_REDIRECT_URI,
        );
    }

    /**
     * Generate OAuth URL for Google Calendar authorization
     * @param {string} state - Base64 encoded state parameter
     * @returns {string} OAuth URL
     */
    generateAuthUrl(state) {
        const oauth2Client = this.getOAuth2Client();

        return oauth2Client.generateAuthUrl({
            access_type: 'offline',
            scope: this.scopes,
            prompt: 'consent',
            state,
        });
    }

    /**
     * Exchange authorization code for tokens
     * @param {string} code - Authorization code from Google
     * @returns {Promise<object>} Tokens object
     */
    async getTokensFromCode(code) {
        const oauth2Client = this.getOAuth2Client();
        const { tokens } = await oauth2Client.getToken(code);
        return tokens;
    }

    /**
     * Get user info from Google OAuth2
     * @param {string} accessToken - Access token
     * @returns {Promise<object>} User info
     */
    async getUserInfo(accessToken) {
        const oauth2Client = this.getOAuth2Client();
        oauth2Client.setCredentials({
            access_token: accessToken,
        });
        const oauth2 = this.google.oauth2({
            auth: oauth2Client,
            version: 'v2',
        });
        const { data } = await oauth2.userinfo.get();
        return data;
    }

    /**
     * Refresh access token using refresh token
     * @param {string} refreshToken - Refresh token
     * @returns {Promise<object>} New credentials
     */
    async refreshAccessToken(refreshToken) {
        const oauth2Client = this.getOAuth2Client();
        oauth2Client.setCredentials({ refresh_token: refreshToken });
        const { credentials } = await oauth2Client.refreshAccessToken();
        return credentials;
    }

    /**
     * Create a calendar event
     * @param {string} accessToken - Access token
     * @param {object} eventData - Event data
     * @returns {Promise<object>} Created event
     */
    async createCalendarEvent(accessToken, eventData) {
        const oauth2Client = this.getOAuth2Client();
        oauth2Client.setCredentials({ access_token: accessToken });

        const calendar = this.google.calendar({ auth: oauth2Client, version: 'v3' });

        const event = {
            summary: eventData.summary,
            description: eventData.description,
            start: eventData.start,
            end: eventData.end,
            ...(eventData.location && { location: eventData.location }),
        };

        const { data } = await calendar.events.insert({
            calendarId: 'primary',
            requestBody: event,
        });

        return data;
    }

    /**
     * Update a calendar event
     * @param {string} accessToken - Access token
     * @param {string} eventId - Event ID to update
     * @param {object} eventData - Event data
     * @returns {Promise<object>} Updated event
     */
    async updateCalendarEvent(accessToken, eventId, eventData) {
        const oauth2Client = this.getOAuth2Client();
        oauth2Client.setCredentials({ access_token: accessToken });

        const calendar = this.google.calendar({ auth: oauth2Client, version: 'v3' });

        const event = {
            summary: eventData.summary,
            description: eventData.description,
            start: eventData.start,
            end: eventData.end,
            ...(eventData.location && { location: eventData.location }),
        };

        const { data } = await calendar.events.update({
            calendarId: 'primary',
            eventId: eventId,
            requestBody: event,
        });

        return data;
    }

    /**
     * Delete a calendar event
     * @param {string} accessToken - Access token
     * @param {string} eventId - Event ID to delete
     * @returns {Promise<void>}
     */
    async deleteCalendarEvent(accessToken, eventId) {
        const oauth2Client = this.getOAuth2Client();
        oauth2Client.setCredentials({ access_token: accessToken });

        const calendar = this.google.calendar({ auth: oauth2Client, version: 'v3' });

        await calendar.events.delete({
            calendarId: 'primary',
            eventId: eventId,
        });
    }
}

const googleCalendarClient = new GoogleCalendarClient();

export default googleCalendarClient;
export { GoogleCalendarClient };
