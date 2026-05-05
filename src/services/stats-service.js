import { Sequelize } from 'sequelize';
import * as dateFns from 'date-fns';
import * as dateFnsUtc from '@date-fns/utc';
import {
    COMPLETE_STATUS_ID,
    DATE_FORMAT,
    DATETIME_FORMAT,
    FIRESTORE_COLLECTIONS,
    FREE_USER_TYPE_ID,
    INCOMPLETE_STATUS_ID,
    MONTHLY_PERIOD_LABEL_FORMAT,
    MONTHLY_PERIOD_UNIT,
    PAGES_TO_TRACK,
    PREMIUM_USER_TYPE_ID,
    UPCOMING_STATUS_ID,
    USER_ACCOUNT_TYPE_ID,
    WEEKLY_PERIOD,
    WEEKLY_PERIOD_LABEL_FORMAT,
    WEEKLY_PERIOD_UNIT,
} from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class StatsService {
    constructor({ logger, database, helper, fireStore }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.fireStore = fireStore;
    }

    /**
     * Get user summary
     *
     * @param {object} filter
     * @param {number=} filter.provider_id Provider id
     * @param {string=} filter.date_from Start date
     * @param {string=} filter.date_to End date
     * @returns {Promise<{
     * total_users: number,
     * periodic_summary: {
     *   [key: string]: {
     *      free: number,
     *      premium: number
     *  }
     * },
     * unique_signups: {
     *  free: number,
     *  premium: number
     *
     * }
     * }>}
     * @throws {InternalServerError} If failed to get users summary
     */
    async getUserSummary(filter) {
        try {
            let periodUnit = MONTHLY_PERIOD_UNIT;

            let periodLabelFormat = MONTHLY_PERIOD_LABEL_FORMAT;

            if (filter.period === WEEKLY_PERIOD) {
                periodUnit = WEEKLY_PERIOD_UNIT;

                periodLabelFormat = WEEKLY_PERIOD_LABEL_FORMAT;
            }

            const endDate = new Date(dateFns.format(filter.date_to, DATE_FORMAT));

            const startDate = new Date(dateFns.format(filter.date_from, DATE_FORMAT));

            const summaryDate = [];

            for (let loopDate = startDate; loopDate <= endDate; loopDate = dateFns.add(loopDate, { [periodUnit]: 1 })) {
                let reformatLoopDate = loopDate;

                if (filter.period !== WEEKLY_PERIOD) {
                    reformatLoopDate = dateFns.startOfMonth(loopDate);
                }

                summaryDate.push({
                    start: dateFns.format(reformatLoopDate, DATE_FORMAT),
                    end: dateFns.format(filter.period !== WEEKLY_PERIOD ? dateFns.endOfMonth(reformatLoopDate) : reformatLoopDate, DATE_FORMAT),
                });
            }

            const summary = {};

            const summaryDateData = await Promise.all(
                summaryDate.map(async (date) =>
                    this.database.models.Users.findAll({
                        attributes: ['type_id', [Sequelize.fn('COUNT', Sequelize.col('id')), 'count']],
                        group: ['type_id'],
                        where: {
                            ...(filter.provider_id ? { provider_id: filter.provider_id } : {}),
                            account_type_id: USER_ACCOUNT_TYPE_ID,
                            created_at: {
                                [Sequelize.Op.gte]: dateFns.startOfDay(new dateFnsUtc.UTCDate(date.start)),
                                [Sequelize.Op.lte]: dateFns.endOfDay(new dateFnsUtc.UTCDate(date.end)),
                            },
                        },
                        raw: true,
                    }),
                ),
            );

            summaryDateData.forEach((dateData, index) => {
                summary[dateFns.format(summaryDate[index].start, periodLabelFormat)] = {
                    free: dateData.find((item) => item.type_id === FREE_USER_TYPE_ID)?.count || 0,
                    premium: dateData.find((item) => item.type_id === PREMIUM_USER_TYPE_ID)?.count || 0,
                };
            });

            const uniqueSignupData = await this.database.models.Users.findAll({
                attributes: ['type_id', [Sequelize.fn('COUNT', Sequelize.col('id')), 'count']],
                group: ['type_id'],
                where: {
                    ...(filter.provider_id ? { provider_id: filter.provider_id } : {}),
                    account_type_id: USER_ACCOUNT_TYPE_ID,
                    created_at: {
                        [Sequelize.Op.gte]: dateFns.startOfDay(new dateFnsUtc.UTCDate()),
                        [Sequelize.Op.lte]: dateFns.endOfDay(new dateFnsUtc.UTCDate()),
                    },
                },
                raw: true,
            });

            const uniqueSignup = {
                free: uniqueSignupData.find((item) => item.type_id === FREE_USER_TYPE_ID)?.count || 0,
                premium: uniqueSignupData.find((item) => item.type_id === PREMIUM_USER_TYPE_ID)?.count || 0,
            };

            uniqueSignup.total = uniqueSignup.free + uniqueSignup.premium;

            const totalUsersByType = await this.database.models.Users.findAll({
                attributes: [[Sequelize.fn('COUNT', Sequelize.col('id')), 'count'], 'type_id'],
                where: { account_type_id: USER_ACCOUNT_TYPE_ID, ...(filter.provider_id ? { provider_id: filter.provider_id } : {}) },
                group: ['type_id'],
                raw: true,
            });

            const totalUsersByTypeMap = {
                free: 0,
                premium: 0,
            };
            totalUsersByType.forEach((item) => {
                totalUsersByTypeMap[item.type_id === FREE_USER_TYPE_ID ? 'free' : 'premium'] += item.count;
            });

            return {
                total_users: totalUsersByTypeMap.free + totalUsersByTypeMap.premium,
                total_users_by_type: totalUsersByTypeMap,
                periodic_summary: summary,
                unique_signups: uniqueSignup,
            };
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get users summary', error);
        }
    }

    /**
     * Get page visits statistics
     *
     * @param {object} filter
     * @param {number=} filter.provider_id Provider id
     * @param {string=} filter.date_from Start date
     * @param {string=} filter.date_to End date
     * @returns {<Promise<{
     *  total_invites: number,
     *  onboarded: { free: number, premium: number, total: number },
     *  not_onboarded: { free: number, premium: number, total: number },
     *  periodic_summary: Array<{
     *    period_label: string,
     *    total_invites: number,
     *    onboarded: { free: number, premium: number, total: number },
     *    not_onboarded: { free: number, premium: number, total: number },
     *  }>
     * }>}
     * Top-level total_invites, onboarded, not_onboarded are overall (all-time); periodic_summary is time series for the date range.
     * @throws {InternalServerError} Failed to get invite statistics
     */
    async getInviteStats(filter) {
        try {
            const inviteWhere = {
                ...(filter && filter.provider_id ? { provider_id: filter.provider_id } : { provider_id: { [Sequelize.Op.ne]: null } }),
                account_type_id: USER_ACCOUNT_TYPE_ID,
            };

            const overallRows = await this.database.models.Users.findAll({
                attributes: [
                    'type_id',
                    [
                        Sequelize.literal('CASE WHEN password IS NOT NULL OR (google_id IS NOT NULL OR apple_id IS NOT NULL) THEN 1 ELSE 0 END'),
                        'onboarded',
                    ],
                    [Sequelize.fn('COUNT', Sequelize.literal('1')), 'cnt'],
                ],
                where: inviteWhere,
                group: ['onboarded', 'type_id'],
                raw: true,
                nest: true,
            });

            const overallOnboarded = { free: 0, premium: 0, total: 0 };
            const overallNotOnboarded = { free: 0, premium: 0, total: 0 };
            overallRows.forEach((row) => {
                const count = parseInt(row.cnt, 10);
                if (row.onboarded) {
                    overallOnboarded[row.type_id === FREE_USER_TYPE_ID ? 'free' : 'premium'] += count;
                    overallOnboarded.total += count;
                } else {
                    overallNotOnboarded[row.type_id === FREE_USER_TYPE_ID ? 'free' : 'premium'] += count;
                    overallNotOnboarded.total += count;
                }
            });

            const periodLabelFormat = filter.period === WEEKLY_PERIOD ? WEEKLY_PERIOD_LABEL_FORMAT : MONTHLY_PERIOD_LABEL_FORMAT;
            const endDate = new Date(dateFns.format(filter.date_to, DATE_FORMAT));
            const startDate = new Date(dateFns.format(filter.date_from, DATE_FORMAT));

            let dateRanges;
            if (filter.period === WEEKLY_PERIOD) {
                dateRanges = this.helper.splitDateRangeIntoChunks(startDate, endDate, 7);
            } else {
                dateRanges = [];
                for (let loopDate = startDate; loopDate <= endDate; loopDate = dateFns.add(loopDate, { months: 1 })) {
                    const reformatLoopDate = dateFns.startOfMonth(loopDate);
                    dateRanges.push({
                        start: dateFns.format(reformatLoopDate, DATE_FORMAT),
                        end: dateFns.format(dateFns.endOfMonth(reformatLoopDate), DATE_FORMAT),
                    });
                }
            }

            const periodicSummary = [];
            for (const range of dateRanges) {
                const rows = await this.database.models.Users.findAll({
                    attributes: [
                        'type_id',
                        [
                            Sequelize.literal('CASE WHEN password IS NOT NULL OR (google_id IS NOT NULL OR apple_id IS NOT NULL) THEN 1 ELSE 0 END'),
                            'onboarded',
                        ],
                        [Sequelize.fn('COUNT', Sequelize.literal('1')), 'cnt'],
                    ],
                    where: {
                        ...inviteWhere,
                        created_at: {
                            [Sequelize.Op.gte]: dateFns.startOfDay(new dateFnsUtc.UTCDate(range.start)),
                            [Sequelize.Op.lte]: dateFns.endOfDay(new dateFnsUtc.UTCDate(range.end)),
                        },
                    },
                    group: ['onboarded', 'type_id'],
                    raw: true,
                    nest: true,
                });

                const periodOnboarded = { free: 0, premium: 0, total: 0 };
                const periodNotOnboarded = { free: 0, premium: 0, total: 0 };
                rows.forEach((row) => {
                    const count = parseInt(row.cnt, 10);
                    if (row.onboarded) {
                        periodOnboarded[row.type_id === FREE_USER_TYPE_ID ? 'free' : 'premium'] += count;
                        periodOnboarded.total += count;
                    } else {
                        periodNotOnboarded[row.type_id === FREE_USER_TYPE_ID ? 'free' : 'premium'] += count;
                        periodNotOnboarded.total += count;
                    }
                });

                const periodLabel = dateFns.format(dateFns.startOfDay(new dateFnsUtc.UTCDate(range.start)), periodLabelFormat);
                periodicSummary.push({
                    period_label: periodLabel,
                    total_invites: periodOnboarded.total + periodNotOnboarded.total,
                    onboarded: periodOnboarded,
                    not_onboarded: periodNotOnboarded,
                });
            }

            return {
                total_invites: overallOnboarded.total + overallNotOnboarded.total,
                onboarded: overallOnboarded,
                not_onboarded: overallNotOnboarded,
                periodic_summary: periodicSummary,
            };
        } catch (error) {
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to get invite statistics', error);
        }
    }

    /**
     * Get page visits statistics
     *
     * @param {object} filter
     * @param {number=} filter.provider_id Provider id
     * @param {string=} filter.date_from Start date
     * @param {string=} filter.date_to End date
     * @param {string=} filter.period 'weekly' | 'monthly' (default monthly)
     * @returns {<Promise<{
     *  periodic_summary: {
     *    period_label: string,
     *    complete: number,
     *    draft: number,
     *    upcoming: number,
     *    canceled: number,
     *    total_count: number,
     *    total_amount_paid: number,
     *  }[]
     *  stats: {
     *    complete: number,
     *    draft: number,
     *    upcoming: number,
     *    canceled: number,
     *    total_count: number,
     *    total_amount_paid: number,
     *  }
     * }>}
     * @throws {InternalServerError} Failed to get visit payment stats
     *
     */
    async getVisitPaymentStats(filter) {
        try {
            const meetingsWhere = {
                include: [
                    {
                        association: 'schedule',
                        required: true,
                        attributes: [],
                        where: {
                            ...(filter && filter.provider_id ? { user_id: filter.provider_id } : {}),
                        },
                    },
                ],
            };

            const overallRows = await this.database.models.Meetings.findAll({
                attributes: [
                    'status_id',
                    [Sequelize.fn('SUM', Sequelize.col('amount_paid')), 'total_amount_paid'],
                    [Sequelize.fn('COUNT', Sequelize.literal('1')), 'total_count'],
                ],
                where: {},
                ...meetingsWhere,
                group: ['status_id'],
                raw: true,
                nest: true,
            });

            const stats = {
                complete: 0,
                draft: 0,
                upcoming: 0,
                canceled: 0,
                total_count: 0,
                total_amount_paid: 0,
            };
            overallRows.forEach((row) => {
                const status =
                    row.status_id === COMPLETE_STATUS_ID
                        ? 'complete'
                        : row.status_id === INCOMPLETE_STATUS_ID
                          ? 'draft'
                          : row.status_id === UPCOMING_STATUS_ID
                            ? 'upcoming'
                            : 'canceled';
                stats[status] += row.total_count;
                stats.total_count += row.total_count;
                stats.total_amount_paid += parseInt(row?.total_amount_paid ?? 0, 10) / 100;
            });

            const periodLabelFormat = filter.period === WEEKLY_PERIOD ? WEEKLY_PERIOD_LABEL_FORMAT : MONTHLY_PERIOD_LABEL_FORMAT;
            const endDate = new Date(dateFns.format(filter.date_to, DATE_FORMAT));
            const startDate = new Date(dateFns.format(filter.date_from, DATE_FORMAT));

            let summaryDate;
            if (filter.period === WEEKLY_PERIOD) {
                summaryDate = this.helper.splitDateRangeIntoChunks(startDate, endDate, 7);
            } else {
                summaryDate = [];
                for (let loopDate = startDate; loopDate <= endDate; loopDate = dateFns.add(loopDate, { months: 1 })) {
                    const reformatLoopDate = dateFns.startOfMonth(loopDate);
                    summaryDate.push({
                        start: dateFns.format(reformatLoopDate, DATE_FORMAT),
                        end: dateFns.format(dateFns.endOfMonth(reformatLoopDate), DATE_FORMAT),
                    });
                }
            }

            const periodStats = [];
            for (const date of summaryDate) {
                const rows = await this.database.models.Meetings.findAll({
                    attributes: [
                        'status_id',
                        [Sequelize.fn('SUM', Sequelize.col('amount_paid')), 'total_amount_paid'],
                        [Sequelize.fn('COUNT', Sequelize.literal('1')), 'total_count'],
                    ],
                    where: {
                        created_at: {
                            [Sequelize.Op.gte]: dateFns.startOfDay(new dateFnsUtc.UTCDate(date.start)),
                            [Sequelize.Op.lte]: dateFns.endOfDay(new dateFnsUtc.UTCDate(date.end)),
                        },
                    },
                    ...meetingsWhere,
                    group: ['status_id'],
                    raw: true,
                    nest: true,
                });

                const periodMapping = {
                    complete: 0,
                    draft: 0,
                    upcoming: 0,
                    canceled: 0,
                    total_count: 0,
                    total_amount_paid: 0,
                };
                rows.forEach((row) => {
                    const status =
                        row.status_id === COMPLETE_STATUS_ID
                            ? 'complete'
                            : row.status_id === INCOMPLETE_STATUS_ID
                              ? 'draft'
                              : row.status_id === UPCOMING_STATUS_ID
                                ? 'upcoming'
                                : 'canceled';
                    periodMapping[status] += row.total_count;
                    periodMapping.total_count += row.total_count;
                    periodMapping.total_amount_paid += parseInt(row?.total_amount_paid ?? 0, 10) / 100;
                });
                periodStats.push({
                    period_label: dateFns.format(new dateFnsUtc.UTCDate(date.start), periodLabelFormat),
                    ...periodMapping,
                });
            }

            return {
                stats,
                periodic_summary: periodStats,
            };
        } catch (error) {
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to get visit payment statistics', error);
        }
    }

    async getPageVisitStats(filter) {
        try {
            const stats = await this.database.models.PageVisits.findAll({
                attributes: ['page', [Sequelize.fn('COUNT', '1'), 'total']],
                where: {
                    created_at: {
                        [Sequelize.Op.gte]: dateFns.format(new Date(`${filter.date_from}T00:00:00.000Z`), DATETIME_FORMAT),
                        [Sequelize.Op.lte]: dateFns.format(new Date(`${filter.date_to}T23:59:59.000Z`), DATETIME_FORMAT),
                    },
                },
                group: ['page'],
            });

            const totalDevice = stats.find((stat) => stat.page === PAGES_TO_TRACK.WELCOME)?.total;

            const pagesToTrack = {};

            Object.keys(PAGES_TO_TRACK).forEach((key) => {
                if (PAGES_TO_TRACK[key] !== PAGES_TO_TRACK.WELCOME) {
                    pagesToTrack[PAGES_TO_TRACK[key]] = {
                        label: key,
                        total: 0,
                    };
                }
            });

            stats.forEach((stat) => {
                if (stat.page !== PAGES_TO_TRACK.WELCOME) {
                    pagesToTrack[stat.page].total = stat.total;
                }
            });

            return {
                total: totalDevice ?? 0,
                pages: Object.keys(pagesToTrack).map((page) => ({
                    page: page,
                    label: pagesToTrack[page].label,
                    total: pagesToTrack[page].total,
                    percentage: totalDevice ? Math.round((pagesToTrack[page].total / totalDevice) * 100) : 0,
                })),
            };
        } catch (error) {
            this.logger.error('Failed to get page visit stats.', error);

            throw new exceptions.InternalServerError('Failed to get page visit stats.', error);
        }
    }

    /**
     * Get user message on ai coach statistics
     *
     * @param {object} filter
     * @param {string=} filter.date_from Start date
     * @param {string=} filter.date_to End date
     * @returns {<Promise<{
     *  total: number,
     *  pages: {
     *     page: string,
     *     label: string,
     *     total: number,
     *     percentage: number
     *  }[]
     * }>}
     * @throws {InternalServerError} Failed to get page visit stats
     *
     */
    async getAiUserMessage(filter) {
        try {
            const dateRanges = this.helper.splitDateRangeIntoChunks(
                new Date(`${filter.date_from}T00:00:00.000Z`),
                new Date(`${filter.date_to}T23:59:59.000Z`),
                7,
            );

            const statistics = await Promise.all(
                dateRanges.map(async (dateRange) => {
                    const messages = await this.fireStore
                        .collectionGroup(FIRESTORE_COLLECTIONS.ROOMS_AI_MESSAGES)
                        .where('parentCollection', '==', FIRESTORE_COLLECTIONS.ROOMS_AI)
                        .where('senderId', '!=', null)
                        .where('createdAt', '>=', new Date(`${dateRange.start}T00:00:00.000Z`).getTime())
                        .where('createdAt', '<=', new Date(`${dateRange.end}T23:59:59.000Z`).getTime())
                        .count()
                        .get();

                    return { ...dateRange, count: messages.data().count };
                }),
            );

            const statisticsMap = {};
            let totalCount = 0;

            statistics.forEach((stat) => {
                const label = dateFns.format(new dateFnsUtc.UTCDate(stat.start), WEEKLY_PERIOD_LABEL_FORMAT);
                statisticsMap[label] = stat.count;
                totalCount += stat.count;
            });

            return {
                total: totalCount,
                stats: statisticsMap,
            };
        } catch (error) {
            this.logger.error('Failed to get user coach prompt stats.', error);
            throw new exceptions.InternalServerError('Failed to get user coach prompt stats.', error);
        }
    }

    async getPromoCodeStats(filter) {
        try {
            const now = new Date();
            const [
                total_promo_codes,
                uniqueUsersResult,
                totalClaimsResult,
                total_vouchers_generated,
                promo_codes_at_capacity,
                active_promo_codes,
                expired_promo_codes,
            ] = await Promise.all([
                this.database.models.PromoCodes.count(),
                this.database.models.UserPromoCodes.findAll({
                    attributes: [[Sequelize.fn('COUNT', Sequelize.fn('DISTINCT', Sequelize.col('user_id'))), 'count']],
                    raw: true,
                }),
                this.database.models.PromoCodes.findAll({
                    attributes: [[Sequelize.fn('SUM', Sequelize.col('total_claimed')), 'sum']],
                    raw: true,
                }),
                this.database.models.UserPromoCodes.count(),
                this.database.models.PromoCodes.count({
                    where: {
                        [Sequelize.Op.and]: [Sequelize.where(Sequelize.col('total_claimed'), Sequelize.Op.gte, Sequelize.col('times_to_claim'))],
                    },
                }),
                this.database.models.PromoCodes.count({
                    where: {
                        [Sequelize.Op.or]: [{ expires_at: null }, { expires_at: { [Sequelize.Op.gte]: now } }],
                    },
                }),
                this.database.models.PromoCodes.count({
                    where: { expires_at: { [Sequelize.Op.lt]: now } },
                }),
            ]);

            const total_claims = parseInt(totalClaimsResult[0]?.sum ?? 0, 10);
            const unique_users_claimed = parseInt(uniqueUsersResult[0]?.count ?? 0, 10);

            return {
                total_promo_codes,
                unique_users_claimed,
                total_claims,
                total_vouchers_generated,
                promo_codes_at_capacity,
                active_promo_codes,
                expired_promo_codes,
            };
        } catch (error) {
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to get promo code statistics', error);
        }
    }
}
