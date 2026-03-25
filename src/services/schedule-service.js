import { Sequelize, Op } from 'sequelize';
import * as dateFns from 'date-fns';
import { ADMIN_ACCOUNT_TYPE_ID, ROLES } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class ScheduleService {
    constructor({ logger, database, helper }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
    }

    async assertNoActiveOverlap(userId, dateRange, excludeId = null) {
        const baseQuery = {
            user_id: userId,
            is_active: true,
            ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
        };

        if (!dateRange.date_start && !dateRange.date_end) {
            const nonCustomScheduleExists = await this.database.models.Schedules.count({
                where: {
                    ...baseQuery,
                    [Op.or]: [
                        { [Op.and]: [{ date_start: null }, { date_end: null }] },
                        { [Op.and]: [{ date_start: { [Op.ne]: null } }, { date_end: { [Op.ne]: null } }] },
                    ],
                },
            });
            if (nonCustomScheduleExists) {
                throw new exceptions.Conflict('This schedule window overlaps another active schedule for this provider.');
            }
            return;
        }
        const mdStart = dateFns.format(dateRange.date_start, 'MM-dd');
        const mdEnd = dateFns.format(dateRange.date_end, 'MM-dd');
        const dayOfYearStart = dateFns.getDayOfYear(dateRange.date_start);
        const dayOfYearEnd = dateFns.getDayOfYear(dateRange.date_end);
        const hasOverlap = await this.database.models.Schedules.count({
            where: {
                ...baseQuery,
                [Op.or]: [
                    { [Op.and]: [{ date_start: null }, { date_end: null }] },
                    {
                        ...(mdStart > mdEnd
                            ? {
                                  [Op.or]: [
                                      Sequelize.where(Sequelize.fn('DAYOFYEAR', Sequelize.col('date_start')), {
                                          [Op.lte]: dayOfYearEnd,
                                      }),
                                      Sequelize.where(Sequelize.fn('DAYOFYEAR', Sequelize.col('date_end')), {
                                          [Op.gte]: dayOfYearStart,
                                      }),
                                  ],
                              }
                            : {
                                  [Op.and]: [
                                      Sequelize.where(Sequelize.fn('DAYOFYEAR', Sequelize.col('date_start')), {
                                          [Op.lte]: dayOfYearEnd,
                                      }),
                                      Sequelize.where(Sequelize.fn('DAYOFYEAR', Sequelize.col('date_end')), {
                                          [Op.gte]: dayOfYearStart,
                                      }),
                                  ],
                              }),
                    },
                ],
            },
        });
        if (hasOverlap) {
            throw new exceptions.Conflict('This schedule window overlaps another active schedule for this provider.');
        }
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
     * @param {string|null} [data.date_start] YYYY-MM-DD
     * @param {string|null} [data.date_end] YYYY-MM-DD
     * @returns {Promise<Schedules>} Schedules model instance
     * @throws {InternalServerError} If failed to create schedule
     */
    async createSchedule(data) {
        const isActive = data.is_active !== undefined ? data.is_active : true;

        const t = await this.database.transaction();
        try {
            await this.database.models.Schedules.findAll({
                where: { user_id: data.userId },
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            if (isActive) {
                await this.assertNoActiveOverlap(data.userId, { date_start: data.date_start, date_end: data.date_end });
            }

            const schedule = await this.database.models.Schedules.create(
                {
                    user_id: data.userId,
                    timezone: data.timezone,
                    description: data.description,
                    availabilities: data.availabilities,
                    is_active: isActive,
                    date_start: data.date_start,
                    date_end: data.date_end,
                },
                { transaction: t },
            );

            await t.commit();

            return schedule;
        } catch (error) {
            await t.rollback();

            if (error instanceof exceptions.BadRequest || error instanceof exceptions.Conflict) {
                throw error;
            }

            this.logger.error('Failed to create schedule.', error);

            throw new exceptions.InternalServerError('Failed to create schedule', error);
        }
    }

    /**
     * Get schedule list
     *
     * @param {object} filter
     * @param {object} filter.auth Authentication object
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
     *
     * Non-admin list uses UTC calendar month and day against recurring windows from date_start/date_end (month/day only).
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
                    include: [{ association: 'roles', required: true, where: { role_id: [ROLES.PROVIDER] }, attributes: [] }],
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
            where: {
                [Op.and]: [
                    ...(filter.auth?.type_id !== ADMIN_ACCOUNT_TYPE_ID
                        ? [
                              { is_active: true },
                              {
                                  [Op.or]: [
                                      {
                                          [Op.and]: [{ date_start: null }, { date_end: null }],
                                      },
                                      {
                                          [Op.and]: [
                                              Sequelize.where(Sequelize.fn('DAYOFYEAR', Sequelize.col('date_start')), {
                                                  [Op.lte]: dateFns.getDayOfYear(new Date()),
                                              }),
                                              Sequelize.where(Sequelize.fn('DAYOFYEAR', Sequelize.col('date_end')), {
                                                  [Op.gte]: dateFns.getDayOfYear(new Date()),
                                              }),
                                          ],
                                      },
                                  ],
                              },
                          ]
                        : [{ user_id: filter.auth?.user_id }]),
                ],
            },
        };

        if (filter.sort !== undefined) {
            options.order = this.helper.parseSortList(
                filter.sort,
                {
                    id: undefined,
                    updated_at: undefined,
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
     * @param {string|null} [data.date_start]
     * @param {string|null} [data.date_end]
     * @returns {Promise<Schedules>} Schedules model instance
     * @throws {InternalServerError} If failed to create schedule
     */
    async updateSchedule(data) {
        const t = await this.database.transaction();
        try {
            const schedule = await this.database.models.Schedules.findOne({
                where: { id: data.id },
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            if (!schedule) {
                await t.rollback();

                throw new exceptions.InternalServerError('Failed to update schedule');
            }

            await this.database.models.Schedules.findAll({
                where: { user_id: schedule.user_id },
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            if (data.timezone !== undefined) {
                schedule.timezone = data.timezone;
            }
            if (data.description !== undefined) {
                schedule.description = data.description;
            }
            if (data.availabilities !== undefined) {
                schedule.availabilities = data.availabilities;
            }
            if (data.is_active !== undefined) {
                schedule.is_active = data.is_active;
            }
            if (data.date_start !== undefined) {
                schedule.date_start = data.date_start;
            }
            if (data.date_end !== undefined) {
                schedule.date_end = data.date_end;
            }

            if (schedule.is_active) {
                await this.assertNoActiveOverlap(
                    schedule.user_id,
                    {
                        date_start: schedule.date_start,
                        date_end: schedule.date_end,
                    },
                    schedule.id,
                );
            }

            await schedule.save({ transaction: t });

            await t.commit();

            await schedule.reload();

            delete schedule.dataValues.deleted_at;

            return schedule;
        } catch (error) {
            await t.rollback();

            if (error instanceof exceptions.BadRequest || error instanceof exceptions.Conflict) {
                throw error;
            }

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

            throw new exceptions.InternalServerError('Failed to check schedule by id', error);
        }
    }
}
