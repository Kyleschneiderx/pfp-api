import { Sequelize } from 'sequelize';
import * as exceptions from '../exceptions/index.js';

export default class AvailabilityService {
    constructor({ logger, database, helper }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
    }

    /**
     * Create availability
     *
     * @param {object} data
     * @param {string} data.name Availability name
     * @param {string} data.timezone Availability timezone
     * @param {object[]} data.rules Availability rules
     * @param {number} data.rules[].day Availability rule day
     * @param {string} data.rules[].starts_at Availability rule start time
     * @param {string} data.rules[].ends_at Availability rule end time
     * @returns {Promise<Availabilities>} Availabilities model instance
     * @throws {InternalServerError} If failed to create availability
     */
    async createAvailability(data) {
        try {
            const avalability = await this.database.models.Availabilities.create(
                {
                    user_id: data.userId,
                    name: data.name,
                    timezone: data.timezone,
                    rules: data.rules.map((rule) => ({
                        day: rule.day,
                        starts_at: rule.starts_at,
                        ends_at: rule.ends_at,
                    })),
                },
                {
                    include: [
                        {
                            model: this.database.models.AvailabilityRules,
                            as: 'rules',
                        },
                    ],
                },
            );

            return avalability;
        } catch (error) {
            this.logger.error('Failed to create availability.', error);

            throw new exceptions.InternalServerError('Failed to create availability', error);
        }
    }

    /**
     * Get availability list
     *
     * @param {object} filter
     * @param {string=} filter.name Availability name
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.pageItems Number of items return per page
     * @returns {Promise<{
     * data: Availabilities[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Availabilities instance and pagination details
     * @throws {InternalServerError} If failed to get availability list
     * @throws {NotFoundError} If no records found
     */
    async getAvailabilityList(filter) {
        const options = {
            nest: true,
            subQuery: false,
            limit: filter.pageItems,
            offset: filter.page * filter.pageItems - filter.pageItems,
            attributes: {
                exclude: ['deleted_at'],
            },
            order: [['id', 'DESC']],
            where: {
                ...(filter.name && { name: { [Sequelize.Op.like]: `%${filter.name}%` } }),
            },
        };

        if (filter.sort !== undefined) {
            options.order = this.helper.parseSortList(
                filter.sort,
                {
                    id: undefined,
                },
                this.database,
            );
        }

        let count;
        let rows;
        try {
            ({ count, rows } = await this.database.models.Availabilities.scope([{ method: ['withRules', { separate: true }] }]).findAndCountAll(
                options,
            ));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get availabilities', error);
        }

        if (!rows.length) throw new exceptions.NotFound('No records found.');

        return {
            data: rows,
            page: filter.page,
            page_items: filter.pageItems,
            max_page: Math.ceil(count / filter.pageItems),
        };
    }

    /**
     * Get availability by id
     *
     * @param {number} id Availability id
     * @returns {Promise<Availabilities>} Availabilities instance
     * @throws {InternalServerError} If failed to get availability
     */
    async getAvailabilityById(id) {
        try {
            return await this.database.models.Availabilities.scope(['withRules']).findOne({
                nest: true,
                subQuery: false,
                attributes: {
                    exclude: ['deleted_at'],
                },
                where: {
                    id: id,
                },
            });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get availability', error);
        }
    }

    /**
     * Remove availability
     *
     * @param {number} id Availability id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to remove availability
     */
    async removeAvailability(id) {
        try {
            await this.database.models.AvailabilityRules.destroy({ where: { availability_id: id } });

            return await this.database.models.Availabilities.destroy({
                where: {
                    id: id,
                },
            });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to remove availability', error);
        }
    }

    /**
     * Update availability
     *
     * @param {object} data
     * @param {number} data.id Availability id
     * @param {string} data.name Availability name
     * @param {string} data.timezone Availability timezone
     * @param {object[]} data.rules Availability rules
     * @param {number} data.rules[].day Availability rule day
     * @param {string} data.rules[].starts_at Availability rule start time
     * @param {string} data.rules[].ends_at Availability rule end time
     * @returns {Promise<Availabilities>} Availabilities model instance
     * @throws {InternalServerError} If failed to create availability
     */
    async updateAvailability(data) {
        try {
            const availability = await this.database.models.Availabilities.findOne({ where: { id: data.id } });

            availability.name = data.name;
            availability.timezone = data.timezone;

            return await this.database.transaction(async (transaction) => {
                await this.database.models.AvailabilityRules.destroy({
                    where: { availability_id: availability.id },
                    force: true,
                    transaction: transaction,
                });

                const rules = await this.database.models.AvailabilityRules.bulkCreate(
                    data.rules.map((rule) => ({
                        availability_id: availability.id,
                        day: rule.day,
                        starts_at: rule.starts_at,
                        ends_at: rule.ends_at,
                    })),
                    { transaction: transaction },
                );

                await availability.save({ transaction: transaction });

                await availability.reload();

                availability.setDataValue('rules', rules);

                return availability;
            });
        } catch (error) {
            this.logger.error('Failed to update availability.', error);

            throw new exceptions.InternalServerError('Failed to update availability', error);
        }
    }

    /**
     * Check if availability exist using id
     *
     * @param {number} id Availability id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check availability by id
     */
    async isAvailabilityExistById(id) {
        try {
            return Boolean(await this.database.models.Availabilities.count({ where: { id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check availability', error);
        }
    }
}
