import { Sequelize } from 'sequelize';
import { ROLES } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';
import { isValidMonthDay, scheduleRowWindowsOverlap } from '../utils/schedule-month-range.js';

const { Op } = Sequelize;

export default class ScheduleService {
    constructor({ logger, database, helper }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
    }

    assertScheduleBoundsValid(monthStart, monthEnd, dayStart, dayEnd) {
        const allNull = monthStart == null && monthEnd == null && dayStart == null && dayEnd == null;
        if (allNull) {
            return;
        }
        if (monthStart == null || monthEnd == null || dayStart == null || dayEnd == null) {
            throw new exceptions.Conflict('month_start, month_end, day_start, and day_end must all be set together, or all omitted for year-round.');
        }
        const ms = Number(monthStart);
        const me = Number(monthEnd);
        const ds = Number(dayStart);
        const de = Number(dayEnd);
        if (!Number.isInteger(ms) || ms < 1 || ms > 12 || !Number.isInteger(me) || me < 1 || me > 12) {
            throw new exceptions.Conflict('month_start and month_end must be integers from 1 to 12.');
        }
        if (!Number.isInteger(ds) || ds < 1 || ds > 31 || !Number.isInteger(de) || de < 1 || de > 31) {
            throw new exceptions.Conflict('day_start and day_end must be integers from 1 to 31.');
        }
        if (!isValidMonthDay(ms, ds) || !isValidMonthDay(me, de)) {
            throw new exceptions.Conflict('day_start and day_end must be valid calendar days for their months.');
        }
    }

    scheduleListDayWindowWhere() {
        const tz = "CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', `Schedules`.`timezone`)";
        const L = `DAYOFYEAR(STR_TO_DATE(CONCAT('2001-', LPAD(MONTH(${tz}), 2, '0'), '-', LPAD(DAYOFMONTH(${tz}), 2, '0')), '%Y-%m-%d'))`;
        const S = `DAYOFYEAR(STR_TO_DATE(CONCAT('2001-', LPAD(\`Schedules\`.\`month_start\`, 2, '0'), '-', LPAD(\`Schedules\`.\`day_start\`, 2, '0')), '%Y-%m-%d'))`;
        const E = `DAYOFYEAR(STR_TO_DATE(CONCAT('2001-', LPAD(\`Schedules\`.\`month_end\`, 2, '0'), '-', LPAD(\`Schedules\`.\`day_end\`, 2, '0')), '%Y-%m-%d'))`;
        const rangeMatch = `((${S} <= ${E} AND ${L} >= ${S} AND ${L} <= ${E}) OR (${S} > ${E} AND (${L} >= ${S} OR ${L} <= ${E})))`;
        const bounded = `(\`Schedules\`.\`month_start\` IS NOT NULL AND \`Schedules\`.\`month_end\` IS NOT NULL AND \`Schedules\`.\`day_start\` IS NOT NULL AND \`Schedules\`.\`day_end\` IS NOT NULL AND ${rangeMatch})`;

        return {
            [Op.or]: [
                {
                    [Op.and]: [{ month_start: null }, { month_end: null }, { day_start: null }, { day_end: null }],
                },
                Sequelize.literal(bounded),
            ],
        };
    }

    async assertNoActiveOverlap(userId, candidate, excludeScheduleId, transaction) {
        const where = { user_id: userId, is_active: true };
        if (excludeScheduleId != null) {
            where.id = { [Op.ne]: excludeScheduleId };
        }
        const actives = await this.database.models.Schedules.findAll({
            where,
            attributes: ['id', 'month_start', 'month_end', 'day_start', 'day_end'],
            transaction,
        });
        for (const row of actives) {
            if (scheduleRowWindowsOverlap(candidate, row)) {
                throw new exceptions.Conflict('This schedule window overlaps another active schedule for this provider.');
            }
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
     * @param {number|null} [data.month_start]
     * @param {number|null} [data.month_end]
     * @param {number|null} [data.day_start]
     * @param {number|null} [data.day_end]
     * @returns {Promise<Schedules>} Schedules model instance
     * @throws {InternalServerError} If failed to create schedule
     */
    async createSchedule(data) {
        const isActive = data.is_active !== undefined ? data.is_active : true;
        const monthStart = data.month_start !== undefined ? data.month_start : null;
        const monthEnd = data.month_end !== undefined ? data.month_end : null;
        const dayStart = data.day_start !== undefined ? data.day_start : null;
        const dayEnd = data.day_end !== undefined ? data.day_end : null;

        this.assertScheduleBoundsValid(monthStart, monthEnd, dayStart, dayEnd);

        const t = await this.database.transaction();
        try {
            await this.database.models.Schedules.findAll({
                where: { user_id: data.userId },
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            const candidate = { month_start: monthStart, month_end: monthEnd, day_start: dayStart, day_end: dayEnd };
            if (isActive) {
                await this.assertNoActiveOverlap(data.userId, candidate, null, t);
            }

            const schedule = await this.database.models.Schedules.create(
                {
                    user_id: data.userId,
                    timezone: data.timezone,
                    description: data.description,
                    availabilities: data.availabilities,
                    is_active: isActive,
                    month_start: monthStart,
                    month_end: monthEnd,
                    day_start: dayStart,
                    day_end: dayEnd,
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
     * Non-admin list uses today's date in each row's `timezone` (MySQL CONVERT_TZ) against inclusive day-level windows.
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
                    include: [{ association: 'roles', required: true, where: { role_id: [ROLES.PROVIDER, ROLES.ADMIN] }, attributes: [] }],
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
                [Op.and]: [{ is_active: true }, ...(filter.auth?.type_id !== ROLES.ADMIN ? [this.scheduleListDayWindowWhere()] : [])],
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
     * @param {number|null} [data.month_start]
     * @param {number|null} [data.month_end]
     * @param {number|null} [data.day_start]
     * @param {number|null} [data.day_end]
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
            if (data.month_start !== undefined) {
                schedule.month_start = data.month_start;
            }
            if (data.month_end !== undefined) {
                schedule.month_end = data.month_end;
            }
            if (data.day_start !== undefined) {
                schedule.day_start = data.day_start;
            }
            if (data.day_end !== undefined) {
                schedule.day_end = data.day_end;
            }

            this.assertScheduleBoundsValid(schedule.month_start, schedule.month_end, schedule.day_start, schedule.day_end);

            if (schedule.is_active) {
                await this.assertNoActiveOverlap(
                    schedule.user_id,
                    {
                        month_start: schedule.month_start,
                        month_end: schedule.month_end,
                        day_start: schedule.day_start,
                        day_end: schedule.day_end,
                    },
                    schedule.id,
                    t,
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
