import { Sequelize } from 'sequelize';
import { ROLES } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class ScheduleService {
    constructor({ logger, database, helper }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
    }

    /**
     * Create schedule
     *
     * @param {object} data
     * @param {string} data.timezone Schedule timezone
     * @param {string} data.description Schedule description
     * @param {object[]} data.availabilities Schedule available time slots
     * @param {number} data.availabilities[].day Schedule available day
     * @param {string} data.availabilities[].starts_at Schedule available day start
     * @param {string} data.availabilities[].ends_at Schedule available day end
     * @param {boolean} data.is_active Schedule active status
     * @param {number} data.duration Schedule duration
     * @returns {Promise<Schedules>} Schedules model instance
     * @throws {InternalServerError} If failed to create schedule
     */
    async createSchedule(data) {
        try {
            const schedule = await this.database.models.Schedules.create({
                user_id: data.userId,
                timezone: data.timezone,
                description: data.description,
                availabilities: data.availabilities,
                is_active: data.is_active,
            });

            return schedule;
        } catch (error) {
            this.logger.error('Failed to create schedule.', error);

            throw new exceptions.InternalServerError('Failed to create schedule', error);
        }
    }

    /**
     * Get schedule list
     *
     * @param {object} filter
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.pageItems Number of items return per page
     * @returns {Promise<{
     * data: Schedules[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Schedules instance and pagination details
     * @throws {InternalServerError} If failed to get schedule list
     * @throws {NotFoundError} If no records found
     */
    async getScheduleList(filter) {
        const options = {
            nest: true,
            subQuery: false,
            limit: filter.pageItems,
            offset: filter.page * filter.pageItems - filter.pageItems,
            attributes: {
                exclude: ['deleted_at'],
            },
            include: [
                {
                    association: 'user',
                    required: true,
                    include: [{ association: 'roles', required: true, where: { role_id: ROLES.PROVIDER }, attributes: [] }],
                },
                {
                    association: 'user_profile',
                    where: {
                        ...(filter.state
                            ? {
                                  [Sequelize.Op.and]: Sequelize.where(
                                      Sequelize.fn('JSON_CONTAINS', Sequelize.col('user_profile.license'), JSON.stringify({ state: filter.state })),
                                      1,
                                  ),
                              }
                            : {}),
                    },
                    required: true,
                },
            ],
            order: [['id', 'DESC']],
            where: { is_active: true },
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
            ({ count, rows } = await this.database.models.Schedules.findAndCountAll(options));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get schedules', error);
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
     * Get schedule by id
     *
     * @param {number} id Schedule id
     * @returns {Promise<Schedules>} Schedules instance
     * @throws {InternalServerError} If failed to get schedule
     */
    async getScheduleById(id) {
        try {
            const schedule = await this.database.models.Schedules.scope(['withProfile']).findOne({
                nest: true,
                subQuery: false,
                attributes: {
                    exclude: ['deleted_at'],
                },
                where: {
                    id: id,
                },
            });

            return schedule;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get schedule', error);
        }
    }

    /**
     * Get schedule
     *
     * @param {number} userId User id
     * @returns {Promise<Schedules>} Schedules instance
     * @throws {InternalServerError} If failed to get schedule
     */
    async getScheduleByUserId(userId) {
        try {
            const schedule = await this.database.models.Schedules.scope(['withProfile']).findOne({
                nest: true,
                subQuery: false,
                attributes: {
                    exclude: ['deleted_at'],
                },
                where: {
                    user_id: userId,
                },
            });

            return schedule;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get schedule', error);
        }
    }

    /**
     * Remove schedule
     *
     * @param {number} id Schedule id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to remove schedule
     */
    async removeSchedule(id) {
        try {
            return await this.database.models.Schedules.destroy({ where: { id: id } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to remove schedule', error);
        }
    }

    /**
     * Update schedule
     *
     * @param {object} data
     * @param {number} data.id Schedule id
     * @param {string} data.description Schedule description
     * @param {string} data.timezone Schedule timezone
     * @param {string} data.description Schedule description
     * @param {object[]} data.availabilities Schedule available time slots
     * @param {number} data.availabilities[].day Schedule available day
     * @param {string} data.availabilities[].starts_at Schedule available day start
     * @param {string} data.availabilities[].ends_at Schedule available day end
     * @param {boolean} data.is_active Schedule active status
     * @param {number} data.duration Schedule duration
     * @returns {Promise<Schedules>} Schedules model instance
     * @throws {InternalServerError} If failed to create schedule
     */
    async updateSchedule(data) {
        try {
            const schedule = await this.database.models.Schedules.findOne({ where: { id: data.id } });

            schedule.timezone = data.timezone;

            schedule.description = data.description;

            schedule.availabilities = data.availabilities;

            schedule.is_active = data.is_active;

            await schedule.save();

            await schedule.reload();

            delete schedule.dataValues.deleted_at;

            return schedule;
        } catch (error) {
            this.logger.error('Failed to update schedule.', error);

            throw new exceptions.InternalServerError('Failed to update schedule', error);
        }
    }

    /**
     * Check if schedule exist using id
     *
     * @param {number} id Schedule id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check schedule by id
     */
    async isScheduleExistById(id) {
        try {
            return Boolean(await this.database.models.Schedules.count({ where: { id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check schedule', error);
        }
    }
}
