import * as exceptions from '../exceptions/index.js';

export default class CalendarConnectionService {
    constructor({ logger, database, keyManager, googleCalendar }) {
        this.database = database;
        this.logger = logger;
        this.keyManager = keyManager;
        this.googleCalendar = googleCalendar;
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
}
