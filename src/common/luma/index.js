import axios from 'axios';
import config from '../../configs/luma.js';

export class Luma {
    baseUrl = null;

    apiKey = null;

    constructor({ apiKey, baseUrl }) {
        this.apiKey = apiKey;
        this.baseUrl = baseUrl;
    }

    async _client(method, url, payload = null) {
        try {
            const response = await axios.request({
                baseURL: this.baseUrl,
                url,
                method: method.toUpperCase(),
                params: method.toUpperCase() === 'GET' ? payload : null,
                data: method.toUpperCase() === 'GET' ? null : payload,
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'x-luma-api-key': this.apiKey,
                },
            });

            return response.data;
        } catch (error) {
            console.log(error);
            if (error.response) {
                throw new Error(`[Luma API] ${error.response.status}: ${error.response.statusText}`, {
                    cause: error.response,
                });
            }

            throw new Error(`[Luma API] ${error.message}`, { cause: error });
        }
    }

    // ==================== Events API ====================

    /**
     * Get Event
     * Return admin information about an event that you have manage access for.
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} Event information
     */
    async getEvent(params = {}) {
        return this._client('GET', '/v1/event/get', params);
    }

    /**
     * Get Guest
     * Get information about a specific guest.
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @param {string} params.email - Guest email
     * @returns {Promise<Object>} Guest information
     */
    async getGuest(params = {}) {
        return this._client('GET', '/v1/event/get-guest', params);
    }

    /**
     * Get Guests
     * List all guests for an event.
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} List of guests
     */
    async getGuests(params = {}) {
        return this._client('GET', '/v1/event/get-guests', params);
    }

    /**
     * List Event Coupons
     * List all coupons for an event.
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} List of coupons
     */
    async listEventCoupons(params = {}) {
        return this._client('GET', '/v1/event/coupons', params);
    }

    /**
     * List Ticket Types
     * List all ticket types for an event.
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} List of ticket types
     */
    async listTicketTypes(params = {}) {
        return this._client('GET', '/v1/event/ticket-types/list', params);
    }

    /**
     * Get Ticket Type
     * Get information about a specific ticket type.
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @param {string} params.ticketTypeId - Ticket type ID
     * @returns {Promise<Object>} Ticket type information
     */
    async getTicketType(params = {}) {
        return this._client('GET', '/v1/event/ticket-type/get', params);
    }

    // ==================== Calendars API ====================

    /**
     * List Events
     * List all events managed by your Calendar.
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of events
     */
    async listEvents(params = {}) {
        return this._client('GET', '/v1/calendar/list-events', params);
    }

    /**
     * List Person Tags
     * List all person tags for your Calendar.
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of person tags
     */
    async listPersonTags(params = {}) {
        return this._client('GET', '/v1/calendar/list-person-tags', params);
    }

    /**
     * Lookup Event
     * Lookup an event by slug.
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} Event information
     */
    async lookupEvent(params = {}) {
        return this._client('GET', '/v1/calendar/lookup-event', params);
    }

    /**
     * List People
     * List all people in your Calendar.
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of people
     */
    async listPeople(params = {}) {
        return this._client('GET', '/v1/calendar/list-people', params);
    }

    /**
     * List Calendar Coupons
     * List all coupons for your Calendar.
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of coupons
     */
    async listCalendarCoupons(params = {}) {
        return this._client('GET', '/v1/calendar/coupons', params);
    }
}

export default new Luma({
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
});
