import { Sequelize } from 'sequelize';
import { v7 as uuid } from 'uuid';
import * as dateFns from 'date-fns';
import * as exceptions from '../exceptions/index.js';

export default class MeetingService {
    constructor({ logger, database, helper }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
    }

    /**
     * Create schedule
     *
     * @param {object} data
     * @param {string} data.userId User id
     * @param {string} data.scheduleId Schedule id
     * @param {string} data.startsAt Meeting start date
     * @returns {Promise<Meetings>} Meetings model instance
     * @throws {InternalServerError} If failed to create meeting
     */
    async createMeeting(data) {
        try {
            const schedule = await this.database.models.Schedules.findOne({
                attributes: { exclude: ['deleted_at'] },
                where: { id: data.scheduleId },
            });

            const hasConflictSlot = await this.database.models.Meetings.count({
                where: {
                    [Sequelize.Op.or]: {
                        starts_at: {
                            [Sequelize.Op.gte]: data.startsAt,
                            [Sequelize.Op.lte]: dateFns.addMinutes(data.startsAt, schedule.duration),
                        },
                        ends_at: {
                            [Sequelize.Op.gte]: data.startsAt,
                            [Sequelize.Op.lte]: dateFns.addMinutes(data.startsAt, schedule.duration),
                        },
                    },
                },
            });
            if (hasConflictSlot) {
                throw new exceptions.Conflict('Time slot already booked. Try to look for another available slot.');
            }

            const meeting = await this.database.models.Meetings.create({
                user_id: data.userId,
                schedule_id: schedule.id,
                slug: uuid(),
                duration: schedule.duration,
                timezone: schedule.timezone,
                starts_at: data.startsAt,
                ends_at: dateFns.addMinutes(data.startsAt, schedule.duration),
            });

            meeting.setDataValue('schedule', schedule);

            return meeting;
        } catch (error) {
            if (error instanceof exceptions.Conflict) {
                throw error;
            }

            this.logger.error('Failed to create meeting.', error);

            throw new exceptions.InternalServerError('Failed to create meeting', error);
        }
    }

    /**
     * Get meeting list
     *
     * @param {object} filter
     * @param {string=} filter.userId Meeting user id
     * @param {string=} filter.search Meeting searchable (schedule name, user name, user email, etc...)
     * @param {string=} filter.availabilityId Schedule availability id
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
    async getMeetingList(filter) {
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
                ...(filter.userId && { user_id: filter.userId }),
                ...(filter.search && {
                    [Sequelize.Op.or]: {
                        '$schedule.name$': { [Sequelize.Op.like]: `%${filter.search}%` },
                        '$user.user_profile.name$': { [Sequelize.Op.like]: `%${filter.search}%` },
                        '$user.email$': { [Sequelize.Op.like]: `%${filter.search}%` },
                    },
                }),
                ...(filter.name && { name: { [Sequelize.Op.like]: `%${filter.name}%` } }),
                ...(filter.slug && { slug: filter.slug }),
                ...(filter.scheduleId && { schedule_id: filter.scheduleId }),
                ...(filter.startsAt && { starts_at: { [Sequelize.Op.gte]: filter.startsAt } }),
                ...(filter.startsAt && filter.endsAt && { ends_at: { [Sequelize.Op.lte]: filter.endsAt } }),
                ...(filter.meetingDate && {
                    starts_at: {
                        [Sequelize.Op.gte]: `${filter.meetingDate}T00:00:00.000Z`,
                        [Sequelize.Op.lte]: `${filter.meetingDate}T23:59:59.000Z`,
                    },
                }),
            },
        };

        if (filter.sort !== undefined) {
            options.order = this.helper.parseSortList(
                filter.sort,
                {
                    id: undefined,
                    name: undefined,
                    starts_at: undefined,
                    ends_at: undefined,
                },
                this.database,
            );
        }

        let count;
        let rows;
        try {
            ({ count, rows } = await this.database.models.Meetings.scope([
                { method: ['withSchedule', { passScope: 'withProfile' }] },
                'withProfile',
            ]).findAndCountAll(options));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meetings', error);
        }

        if (!rows.length) throw new exceptions.NotFound('No records found.');

        rows.forEach((row) => {
            row.user_profile.photo = this.helper.generatePublicAssetUrl(row.user_profile.photo);

            row.schedule.user_profile.photo = this.helper.generatePublicAssetUrl(row.schedule.user_profile.photo);
        });

        return {
            data: rows,
            page: filter.page,
            page_items: filter.pageItems,
            max_page: Math.ceil(count / filter.pageItems),
        };
    }

    /**
     * Get meeting by id
     *
     * @param {number} id Meeting id/slug
     * @returns {Promise<Meetings>} Meeting instance
     * @throws {InternalServerError} If failed to get meeting
     */
    async getMeetingById(id) {
        try {
            const meeting = await this.database.models.Meetings.scope([
                { method: ['withSchedule', { passScope: 'withProfile' }] },
                'withProfile',
            ]).findOne({
                nest: true,
                subQuery: false,
                attributes: {
                    exclude: ['deleted_at'],
                },
                where: {
                    [Sequelize.Op.or]: {
                        id: id,
                        slug: id,
                    },
                },
            });

            meeting.user_profile.photo = this.helper.generatePublicAssetUrl(meeting.user_profile.photo);

            meeting.schedule.user_profile.photo = this.helper.generatePublicAssetUrl(meeting.schedule.user_profile.photo);

            return meeting;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meeting', error);
        }
    }

    /**
     * Remove meeting
     *
     * @param {number} id Meeting id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to remove meeting
     */
    async removeMeeting(id) {
        try {
            return await this.database.models.Meetings.destroy({ where: { id: id } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to remove meeting', error);
        }
    }

    /**
     * Update meeting
     *
     * @param {object} data
     * @param {number} data.id Meeting id
     * @param {string} data.startsAt Meeting start date
     * @returns {Promise<Meetings>} Schedules model instance
     * @throws {InternalServerError} If failed to update meeting
     */
    async updateMeeting(data) {
        try {
            const meeting = await this.database.models.Meetings.scope(['withSchedule']).findOne({ where: { id: data.id } });

            meeting.name = data.name;

            if (!dateFns.isEqual(new Date(meeting.starts_at), new Date(data.startsAt))) {
                meeting.ends_at = dateFns.addMinutes(data.startsAt, meeting.schedule.duration);
            }

            meeting.starts_at = data.startsAt;

            meeting.duration = meeting.schedule.duration;

            await meeting.save();

            await meeting.reload();

            delete meeting.dataValues.deleted_at;

            return meeting;
        } catch (error) {
            this.logger.error('Failed to update meeting.', error);

            throw new exceptions.InternalServerError('Failed to update meeting', error);
        }
    }

    /**
     * Check if meeting exist using id or slug
     *
     * @param {number} id Meeting id/slug
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check meeting by id or slug
     */
    async isMeetingExistByIdOrSlug(id) {
        try {
            return Boolean(
                await this.database.models.Meetings.count({
                    where: {
                        [Sequelize.Op.or]: {
                            id: id,
                            slug: id,
                        },
                    },
                }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check meeting', error);
        }
    }
}
