import * as exceptions from '../exceptions/index.js';

export default class EventService {
    constructor({ logger, luma }) {
        this.logger = logger;
        this.luma = luma;
    }

    /**
     * Get event information
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} Event information
     * @throws {InternalServerError} If failed to get event
     */
    async getEvent(params = {}) {
        try {
            return await this.luma.getEvent(params);
        } catch (error) {
            this.logger.error('Failed to get event', error);

            throw new exceptions.InternalServerError('Failed to get event', error);
        }
    }

    /**
     * Get guest information
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @param {string} params.email - Guest email
     * @returns {Promise<Object>} Guest information
     * @throws {InternalServerError} If failed to get guest
     */
    async getGuest(params = {}) {
        try {
            return await this.luma.getGuest(params);
        } catch (error) {
            this.logger.error('Failed to get guest', error);

            throw new exceptions.InternalServerError('Failed to get guest', error);
        }
    }

    /**
     * Get all guests for an event
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} List of guests
     * @throws {InternalServerError} If failed to get guests
     */
    async getGuests(params = {}) {
        try {
            return await this.luma.getGuests(params);
        } catch (error) {
            this.logger.error('Failed to get guests', error);

            throw new exceptions.InternalServerError('Failed to get guests', error);
        }
    }

    /**
     * List event coupons
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} List of coupons
     * @throws {InternalServerError} If failed to list event coupons
     */
    async listEventCoupons(params = {}) {
        try {
            return await this.luma.listEventCoupons(params);
        } catch (error) {
            this.logger.error('Failed to list event coupons', error);

            throw new exceptions.InternalServerError('Failed to list event coupons', error);
        }
    }

    /**
     * List ticket types for an event
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} List of ticket types
     * @throws {InternalServerError} If failed to list ticket types
     */
    async listTicketTypes(params = {}) {
        try {
            return await this.luma.listTicketTypes(params);
        } catch (error) {
            this.logger.error('Failed to list ticket types', error);

            throw new exceptions.InternalServerError('Failed to list ticket types', error);
        }
    }

    /**
     * Get ticket type information
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @param {string} params.ticketTypeId - Ticket type ID
     * @returns {Promise<Object>} Ticket type information
     * @throws {InternalServerError} If failed to get ticket type
     */
    async getTicketType(params = {}) {
        try {
            return await this.luma.getTicketType(params);
        } catch (error) {
            this.logger.error('Failed to get ticket type', error);

            throw new exceptions.InternalServerError('Failed to get ticket type', error);
        }
    }

    /**
     * List all events managed by your Calendar
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of events
     * @throws {InternalServerError} If failed to list events
     */
    async listEvents(params = {}) {
        try {
            const events = await this.luma.listEvents(params);

            return {
                data: events.entries?.map((entry) => entry.event),
                next_page_id: events.next_page_id,
                page_items: params.pagination_limit,
                has_next_page: events.has_more,
            };
        } catch (error) {
            this.logger.error('Failed to list events', error);

            throw new exceptions.InternalServerError('Failed to list events', error);
        }
    }

    /**
     * List person tags for your Calendar
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of person tags
     * @throws {InternalServerError} If failed to list person tags
     */
    async listPersonTags(params = {}) {
        try {
            return await this.luma.listPersonTags(params);
        } catch (error) {
            this.logger.error('Failed to list person tags', error);

            throw new exceptions.InternalServerError('Failed to list person tags', error);
        }
    }

    /**
     * Lookup event by slug
     * @param {Object} params - Query parameters
     * @param {string} params.slug - Event slug
     * @returns {Promise<Object>} Event information
     * @throws {InternalServerError} If failed to lookup event
     */
    async lookupEvent(params = {}) {
        try {
            return await this.luma.lookupEvent(params);
        } catch (error) {
            this.logger.error('Failed to lookup event', error);

            throw new exceptions.InternalServerError('Failed to lookup event', error);
        }
    }

    /**
     * List people in your Calendar
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of people
     * @throws {InternalServerError} If failed to list people
     */
    async listPeople(params = {}) {
        try {
            return await this.luma.listPeople(params);
        } catch (error) {
            this.logger.error('Failed to list people', error);

            throw new exceptions.InternalServerError('Failed to list people', error);
        }
    }

    /**
     * List calendar coupons
     * @param {Object} params - Query parameters
     * @returns {Promise<Object>} List of coupons
     * @throws {InternalServerError} If failed to list calendar coupons
     */
    async listCalendarCoupons(params = {}) {
        try {
            return await this.luma.listCalendarCoupons(params);
        } catch (error) {
            this.logger.error('Failed to list calendar coupons', error);

            throw new exceptions.InternalServerError('Failed to list calendar coupons', error);
        }
    }
}
