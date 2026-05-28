import { Op } from 'sequelize';
import * as dateFnsTz from 'date-fns-tz';
import * as exceptions from '../exceptions/index.js';
import { APP_OPEN_URL, CANCELED_STATUS_ID, DEEPLINK_URL_OPTIONS } from '../constants/index.js';

export default class CalendarConnectionService {
    constructor({ logger, database, keyManager, googleCalendar, helper }) {
        this.database = database;
        this.logger = logger;
        this.keyManager = keyManager;
        this.googleCalendar = googleCalendar;
        this.helper = helper;
    }

    /**
     * Encrypt token using KeyManager
     * @param {string} token Token to encrypt
     * @returns {object} Encrypted token with iv and tag
     */
    _encryptToken(token) {
        const activeKey = this.keyManager.getActiveKey();
        return this.keyManager.encrypt(activeKey.key, Buffer.from(token));
    }

    /**
     * Get calendar connection status for a user
     * @param {number} userId User ID
     * @returns {Promise<object>} Connection status
     * @throws {InternalServerError} If failed to get connection status
     */
    async getConnectionStatus(userId) {
        try {
            const connections = await this.database.models.CalendarConnections.findAll({
                where: { user_id: userId },
                attributes: ['id', 'provider', 'email', 'connected', 'connected_at', 'expires_at', 'created_at', 'updated_at'],
            });

            return {
                connected: connections.some((conn) => conn.connected),
                providers: connections.map((conn) => ({
                    provider: conn.provider,
                    email: conn.email,
                    connected: conn.connected,
                    connected_at: conn.connected_at,
                    expires_at: conn.expires_at,
                })),
            };
        } catch (error) {
            this.logger.error('Failed to get calendar connection status', error);
            throw new exceptions.InternalServerError('Failed to get calendar connection status', error);
        }
    }

    /**
     * Initiate Google Calendar OAuth flow
     * @param {number} userId User ID
     * @returns {Promise<string>} OAuth URL
     * @throws {InternalServerError} If failed to generate OAuth URL
     */
    async initiateGoogleAuth(userId) {
        try {
            const state = Buffer.from(JSON.stringify({ user_id: userId })).toString('base64');
            return this.googleCalendar.generateAuthUrl(state);
        } catch (error) {
            this.logger.error('Failed to initiate Google Calendar auth', error);
            throw new exceptions.InternalServerError('Failed to initiate Google Calendar auth', error);
        }
    }

    /**
     * Handle Google OAuth callback
     * @param {number} userId User ID
     * @param {string} code Authorization code from Google
     * @returns {Promise<object>} Connection details
     * @throws {InternalServerError} If failed to exchange code for tokens
     * @throws {UnprocessableEntity} If code is invalid
     */
    async handleGoogleCallback(userId, code) {
        try {
            const tokens = await this.googleCalendar.getTokensFromCode(code);

            if (!tokens.access_token) {
                throw new exceptions.UnprocessableEntity('Invalid authorization code');
            }

            const userInfo = await this.googleCalendar.getUserInfo(tokens.access_token);

            const encryptedAccessToken = this._encryptToken(tokens.access_token);
            const encryptedRefreshToken = tokens.refresh_token ? this._encryptToken(tokens.refresh_token) : null;

            const defaults = {
                user_id: userId,
                provider: 'google',
                email: userInfo.email,
                access_token: encryptedAccessToken.ciphertext,
                refresh_token: encryptedRefreshToken?.ciphertext || null,
                expires_at: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
                connected: true,
                connected_at: new Date(),
                encrypt_meta: {
                    access_token: {
                        iv: encryptedAccessToken.iv,
                        tag: encryptedAccessToken.tag,
                        kid: this.keyManager.getActiveKey().keyId,
                    },
                    ...(encryptedRefreshToken
                        ? {
                              refresh_token: {
                                  iv: encryptedRefreshToken.iv,
                                  tag: encryptedRefreshToken.tag,
                                  kid: this.keyManager.getActiveKey().keyId,
                              },
                          }
                        : {}),
                },
            };

            // Find existing active record
            let connection = await this.database.models.CalendarConnections.findOne({
                where: { user_id: userId, provider: 'google' },
            });

            if (connection) {
                // Update existing record
                const updates = {
                    email: userInfo.email,
                    access_token: encryptedAccessToken.ciphertext,
                    expires_at: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
                    connected: true,
                    connected_at: new Date(),
                    encrypt_meta: {
                        access_token: {
                            iv: encryptedAccessToken.iv,
                            tag: encryptedAccessToken.tag,
                            kid: this.keyManager.getActiveKey().keyId,
                        },
                    },
                };

                if (encryptedRefreshToken) {
                    updates.refresh_token = encryptedRefreshToken.ciphertext;
                    updates.encrypt_meta.refresh_token = {
                        iv: encryptedRefreshToken.iv,
                        tag: encryptedRefreshToken.tag,
                        kid: this.keyManager.getActiveKey().keyId,
                    };
                }

                await connection.update(updates);
            } else {
                // Create new record
                connection = await this.database.models.CalendarConnections.create(defaults);
            }

            return {
                provider: 'google',
                email: userInfo.email,
                connected: true,
                connected_at: connection.connected_at,
            };
        } catch (error) {
            if (error instanceof exceptions.UnprocessableEntity) {
                throw error;
            }

            throw new exceptions.InternalServerError('Failed to handle Google Calendar callback', error);
        }
    }

    /**
     * Disconnect calendar connection
     * @param {number} userId User ID
     * @param {string} provider Provider name (e.g., 'google')
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to disconnect
     * @throws {NotFound} If connection not found
     */
    async disconnectCalendar(userId, provider) {
        try {
            const connection = await this.database.models.CalendarConnections.findOne({
                where: { user_id: userId, provider },
            });

            if (!connection) {
                throw new exceptions.NotFound('Calendar connection not found');
            }

            await connection.destroy({ force: true });

            return true;
        } catch (error) {
            if (error instanceof exceptions.NotFound) {
                throw error;
            }
            this.logger.error('Failed to disconnect calendar', error);
            throw new exceptions.InternalServerError('Failed to disconnect calendar', error);
        }
    }

    /**
     * Refresh access token using refresh token
     * @param {object} connection Calendar connection record
     * @returns {Promise<object>} Updated connection with new tokens
     * @throws {InternalServerError} If failed to refresh token
     * @throws {Unauthorized} If refresh fails due to invalid credentials
     */
    async refreshAccessToken(connection) {
        try {
            connection.decryptData();
            const refreshToken = connection.refresh_token;

            if (!refreshToken) {
                throw new exceptions.Unauthorized('No refresh token available');
            }

            const credentials = await this.googleCalendar.refreshAccessToken(refreshToken);

            const encryptedAccessToken = this._encryptToken(credentials.access_token);

            await connection.update({
                access_token: encryptedAccessToken.ciphertext,
                expires_at: credentials.expiry_date ? new Date(credentials.expiry_date) : null,
                encrypt_meta: {
                    ...connection.encrypt_meta,
                    access_token: {
                        iv: encryptedAccessToken.iv,
                        tag: encryptedAccessToken.tag,
                        kid: this.keyManager.getActiveKey().keyId,
                    },
                },
            });

            return connection;
        } catch (error) {
            if (error.response?.status === 401 || error.response?.status === 403) {
                await connection.update({ connected: false });
                throw new exceptions.Unauthorized('Calendar connection expired. Please reconnect.');
            }
            this.logger.error('Failed to refresh access token', error);
            throw new exceptions.InternalServerError('Failed to refresh access token', error);
        }
    }

    /**
     * Get valid access token for connection (refresh if needed)
     * @param {object} connection Calendar connection record
     * @returns {Promise<string>} Valid access token
     * @throws {Unauthorized} If token cannot be refreshed
     */
    async _getValidAccessToken(connection) {
        const expiresAt = connection.expires_at;
        const now = new Date();

        if (!expiresAt || expiresAt > now) {
            connection.decryptData();
            if (connection.access_token) return connection.access_token;
        }

        const refreshed = await this.refreshAccessToken(connection);
        refreshed.decryptData();
        return refreshed.access_token;
    }

    /**
     * Create calendar event in user's Google Calendar
     * @param {number} userId User ID
     * @param {object} eventData Event data
     * @param {string} eventData.summary Event title
     * @param {string} eventData.description Event description
     * @param {Date} eventData.start Start time
     * @param {Date} eventData.end End time
     * @param {string=} eventData.timeZone Time zone (default: UTC)
     * @param {string=} eventData.location Event location
     * @returns {Promise<object>} Created event details
     * @throws {InternalServerError} If failed to create event
     * @throws {NotFound} If no connected calendar found
     * @throws {Unauthorized} If calendar connection expired
     */
    async createCalendarEvent(userId, eventData) {
        try {
            const connection = await this.database.models.CalendarConnections.findOne({
                where: { user_id: userId, provider: 'google', connected: true },
            });

            if (!connection) {
                throw new exceptions.NotFound('No connected Google Calendar found');
            }

            const accessToken = await this._getValidAccessToken(connection);
            const createdEvent = await this.googleCalendar.createCalendarEvent(accessToken, eventData);

            return {
                event_id: createdEvent.id,
                html_link: createdEvent.htmlLink,
                summary: createdEvent.summary,
                start: createdEvent.start,
                end: createdEvent.end,
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound || error instanceof exceptions.Unauthorized) {
                throw error;
            }
            this.logger.error('Failed to create calendar event', error);
            throw new exceptions.InternalServerError('Failed to create calendar event', error);
        }
    }

    /**
     * Sync a provider's meetings to their Google Calendar.
     * Finds all non-canceled meetings linked to the provider's schedules
     * and creates/updates Google Calendar events.
     *
     * @param {number} userId - Provider user id
     * @returns {Promise<object>} Sync results
     * @throws {InternalServerError} If sync fails
     * @throws {NotFound} If no connected calendar found
     * @throws {Unauthorized} If calendar connection expired
     */
    async syncMeetingsToGoogleCalendar(userId) {
        try {
            const connection = await this.database.models.CalendarConnections.findOne({
                where: { user_id: userId, provider: 'google', connected: true },
            });

            if (!connection) {
                throw new exceptions.NotFound('No connected Google Calendar found');
            }

            const accessToken = await this._getValidAccessToken(connection);

            // Find all schedules for this provider
            const schedules = await this.database.models.Schedules.findAll({
                attributes: ['id', 'description', 'timezone'],
                where: { user_id: userId },
            });

            if (!schedules.length) {
                return { synced: 0, updated: 0, errors: 0, total: 0, details: [] };
            }

            const scheduleIds = schedules.map((s) => s.id);
            const scheduleMap = {};
            schedules.forEach((s) => {
                scheduleMap[s.id] = s;
            });

            // Find all non-canceled meetings for these schedules
            const meetings = await this.database.models.Meetings.findAll({
                attributes: { exclude: ['transcription'] },
                where: {
                    schedule_id: { [Op.in]: scheduleIds },
                    status_id: { [Op.ne]: CANCELED_STATUS_ID },
                },
                include: [
                    {
                        association: 'schedule',
                        attributes: ['id', 'description', 'timezone'],
                    },
                    {
                        association: 'user',
                        attributes: ['id', 'email'],
                        include: [{ association: 'user_profile', attributes: ['name'] }],
                    },
                ],
            });

            const details = [];
            let synced = 0;
            let updated = 0;
            let errors = 0;

            for (const meeting of meetings) {
                const detail = {
                    meeting_id: meeting.id,
                    meeting_slug: meeting.slug,
                    starts_at: meeting.starts_at,
                    ends_at: meeting.ends_at,
                    status: null,
                    error: null,
                };

                try {
                    const eventData = this._buildEventData(meeting);

                    if (meeting.google_event_id) {
                        // Update existing event
                        await this.googleCalendar.updateCalendarEvent(accessToken, meeting.google_event_id, eventData);
                        await meeting.update(
                            {
                                google_event_synced_at: new Date(),
                            },
                            { individualHooks: false },
                        );
                        detail.status = 'updated';
                        updated++;
                    } else {
                        // Create new event
                        const createdEvent = await this.googleCalendar.createCalendarEvent(accessToken, eventData);
                        await meeting.update(
                            {
                                google_event_id: createdEvent.id,
                                google_event_synced_at: new Date(),
                            },
                            { individualHooks: false },
                        );
                        detail.status = 'synced';
                        detail.event_id = createdEvent.id;
                        synced++;
                    }
                } catch (error) {
                    detail.status = 'error';
                    detail.error = error.message;
                    errors++;
                    this.logger.error(`Failed to sync meeting ${meeting.id} to Google Calendar`, error);
                }

                details.push(detail);
            }

            return {
                synced,
                updated,
                errors,
                total: meetings.length,
                details,
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound || error instanceof exceptions.Unauthorized) {
                throw error;
            }
            this.logger.error('Failed to sync meetings to Google Calendar', error);
            throw new exceptions.InternalServerError('Failed to sync meetings to Google Calendar', error);
        }
    }

    /**
     * Build Google Calendar event data from a meeting record.
     *
     * @param {object} meeting - Meeting model instance
     * @returns {object} Event data for Google Calendar API
     */
    _buildEventData(meeting) {
        const patientName = meeting.user?.user_profile?.name || 'Patient';
        const scheduleDescription =
            meeting.schedule?.description ||
            'Scheduled consultation to discuss current concerns, symptoms, medical history, and recommended care plan.';
        const summary = `Pelvic Floor Pro Visit with ${patientName}`;
        const tz = meeting.schedule?.timezone || 'UTC';

        // Convert UTC database times to the schedule's timezone
        const start = dateFnsTz.formatInTimeZone(new Date(meeting.starts_at), tz, "yyyy-MM-dd'T'HH:mm:ss.SSSXXX");
        const end = dateFnsTz.formatInTimeZone(new Date(meeting.ends_at), tz, "yyyy-MM-dd'T'HH:mm:ss.SSSXXX");

        return {
            summary,
            description: scheduleDescription,
            start: {
                dateTime: start,
                timeZone: tz,
            },
            end: {
                dateTime: end,
                timeZone: tz,
            },
        };
    }

    /**
     * Delete a Google Calendar event and clear the reference on a meeting.
     *
     * @param {number} meetingId - Meeting ID to un-sync
     * @returns {Promise<object>} Deletion result
     * @throws {InternalServerError} If deletion fails
     */
    async deleteCalendarEvent(meetingId) {
        try {
            const meeting = await this.database.models.Meetings.findOne({
                where: { id: meetingId },
                attributes: ['id', 'schedule_id', 'google_event_id', 'google_event_synced_at'],
            });

            if (!meeting) {
                return { deleted: false, reason: 'meeting_not_found' };
            }

            if (!meeting.google_event_id) {
                return { deleted: false, reason: 'no_event_linked' };
            }

            // Find the provider schedule to determine which user (provider) owns this meeting
            const schedule = await this.database.models.Schedules.findOne({
                where: { id: meeting.schedule_id },
                attributes: ['user_id'],
            });

            if (!schedule) {
                return { deleted: false, reason: 'schedule_not_found' };
            }

            const connection = await this.database.models.CalendarConnections.findOne({
                where: { user_id: schedule.user_id, provider: 'google', connected: true },
            });

            if (!connection) {
                return { deleted: false, reason: 'no_connected_calendar' };
            }

            const accessToken = await this._getValidAccessToken(connection);

            await this.googleCalendar.deleteCalendarEvent(accessToken, meeting.google_event_id);

            await meeting.update(
                {
                    google_event_id: null,
                    google_event_synced_at: null,
                },
                { individualHooks: false },
            );

            return { deleted: true, meeting_id: meeting.id, event_id: meeting.google_event_id };
        } catch (error) {
            this.logger.error('Failed to delete calendar event', error);
            throw new exceptions.InternalServerError('Failed to delete calendar event', error);
        }
    }

    /**
     * Un-sync (remove) all Google Calendar events for meetings linked to the provider's schedules.
     * This is the reverse of syncMeetingsToGoogleCalendar.
     *
     * @param {number} userId - Provider user id
     * @returns {Promise<object>} Unsync results
     * @throws {InternalServerError} If unsync fails
     */
    async unsyncMeetingsToGoogleCalendar(userId) {
        try {
            const connection = await this.database.models.CalendarConnections.findOne({
                where: { user_id: userId, provider: 'google', connected: true },
            });

            if (!connection) {
                throw new exceptions.NotFound('No connected Google Calendar found');
            }

            const accessToken = await this._getValidAccessToken(connection);

            // Find all schedules for this provider
            const schedules = await this.database.models.Schedules.findAll({
                attributes: ['id'],
                where: { user_id: userId },
            });

            if (!schedules.length) {
                return { unsynced: 0, errors: 0, total: 0, details: [] };
            }

            const scheduleIds = schedules.map((s) => s.id);

            // Find all meetings that have a google_event_id linked to the provider's schedules
            const meetings = await this.database.models.Meetings.findAll({
                attributes: ['id', 'slug', 'google_event_id', 'starts_at'],
                where: {
                    schedule_id: { [Op.in]: scheduleIds },
                    google_event_id: { [Op.ne]: null },
                },
            });

            const details = [];
            let unsynced = 0;
            let errors = 0;

            for (const meeting of meetings) {
                const detail = {
                    meeting_id: meeting.id,
                    meeting_slug: meeting.slug,
                    event_id: meeting.google_event_id,
                    status: null,
                    error: null,
                };

                try {
                    await this.googleCalendar.deleteCalendarEvent(accessToken, meeting.google_event_id);

                    await meeting.update(
                        {
                            google_event_id: null,
                            google_event_synced_at: null,
                        },
                        { individualHooks: false },
                    );

                    detail.status = 'unsynced';
                    unsynced++;
                } catch (error) {
                    detail.status = 'error';
                    detail.error = error.message;
                    errors++;
                    this.logger.error(`Failed to unsync meeting ${meeting.id} from Google Calendar`, error);
                }

                details.push(detail);
            }

            return {
                unsynced,
                errors,
                total: meetings.length,
                details,
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound || error instanceof exceptions.Unauthorized) {
                throw error;
            }
            this.logger.error('Failed to un-sync meetings from Google Calendar', error);
            throw new exceptions.InternalServerError('Failed to un-sync meetings from Google Calendar', error);
        }
    }

    /**
     * Sync a single meeting to the provider's Google Calendar.
     * Checks provider_settings.calendar_enabled before creating the event.
     *
     * @param {number} meetingId - Meeting ID to sync
     * @returns {Promise<object>} Sync result
     */
    async syncSingleMeetingToCalendar(meetingId) {
        try {
            const meeting = await this.database.models.Meetings.findOne({
                attributes: { exclude: ['transcription'] },
                where: { id: meetingId },
                include: [
                    {
                        association: 'schedule',
                        attributes: ['id', 'user_id', 'description', 'timezone'],
                    },
                    {
                        association: 'user',
                        attributes: ['id', 'email'],
                        include: [{ association: 'user_profile', attributes: ['name'] }],
                    },
                ],
            });

            if (!meeting) {
                return { synced: false, reason: 'meeting_not_found' };
            }

            if (meeting.google_event_id) {
                return { synced: false, reason: 'already_synced' };
            }

            // Find the provider (schedule owner)
            const schedule = meeting.schedule;
            if (!schedule) {
                return { synced: false, reason: 'schedule_not_found' };
            }

            const provider = await this.database.models.Users.findOne({
                attributes: ['id', 'metadata'],
                where: { id: schedule.user_id },
            });

            if (!provider) {
                return { synced: false, reason: 'provider_not_found' };
            }

            // Check provider_settings.calendar_enabled
            const providerSettings = provider.metadata?.provider_settings;
            if (!providerSettings?.calendar_enabled) {
                return { synced: false, reason: 'calendar_disabled' };
            }

            // Check if provider has a connected Google Calendar
            const connection = await this.database.models.CalendarConnections.findOne({
                where: { user_id: provider.id, provider: 'google', connected: true },
            });

            if (!connection) {
                return { synced: false, reason: 'no_connected_calendar' };
            }

            const accessToken = await this._getValidAccessToken(connection);

            const eventData = this._buildEventData(meeting);

            const createdEvent = await this.googleCalendar.createCalendarEvent(accessToken, eventData);

            await meeting.update(
                {
                    google_event_id: createdEvent.id,
                    google_event_synced_at: new Date(),
                },
                { individualHooks: false },
            );

            return {
                synced: true,
                event_id: createdEvent.id,
                html_link: createdEvent.htmlLink,
            };
        } catch (error) {
            this.logger.error(`Failed to sync meeting ${meetingId} to Google Calendar`, error);
            return { synced: false, reason: 'error', error: error.message };
        }
    }
}
