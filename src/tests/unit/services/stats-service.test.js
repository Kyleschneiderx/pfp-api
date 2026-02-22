import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import StatsService from '../../../services/stats-service.js';
import { WEEKLY_PERIOD, MONTHLY_PERIOD, PAGES_TO_TRACK, FIRESTORE_COLLECTIONS, CANCELED_STATUS_ID, COMPLETE_STATUS_ID, INCOMPLETE_STATUS_ID, UPCOMING_STATUS_ID } from '../../../constants/index.js';
import { Sequelize } from 'sequelize';

describe('StatsService', () => {
    let logger;
    let database;
    let helper;
    let fireStore;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                Users: {
                    findAll: jest.fn(),
                    count: jest.fn(),
                },
                PageVisits: {
                    findAll: jest.fn(),
                },
                Meetings: {
                    findAll: jest.fn(),
                },
            },
        };
        helper = {
            splitDateRangeIntoChunks: jest.fn(),
        };
        fireStore = {
            collectionGroup: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            count: jest.fn().mockReturnThis(),
            get: jest.fn(),
        };
        service = new StatsService({ logger, database, helper, fireStore });
    });

    describe('getUserSummary', () => {
        it('returns user summary with monthly period', async () => {
            const filter = {
                date_from: '2025-01-01',
                date_to: '2025-01-31',
                period: 'monthly',
            };
            database.models.Users.findAll.mockResolvedValue([
                { type_id: 1, count: 10 },
                { type_id: 2, count: 5 },
            ]);
            database.models.Users.count.mockResolvedValue(100);

            const result = await service.getUserSummary(filter);

            expect(result).toHaveProperty('total_users', 100);
            expect(result).toHaveProperty('periodic_summary');
            expect(result).toHaveProperty('unique_signups');
        });

        it('returns user summary with weekly period', async () => {
            const filter = {
                date_from: '2025-01-01',
                date_to: '2025-01-14',
                period: WEEKLY_PERIOD,
            };
            database.models.Users.findAll.mockResolvedValue([]);
            database.models.Users.count.mockResolvedValue(50);

            const result = await service.getUserSummary(filter);

            expect(result.total_users).toBe(50);
        });

        it('throws InternalServerError on failure', async () => {
            database.models.Users.findAll.mockRejectedValue(new Error('DB error'));

            await expect(
                service.getUserSummary({ date_from: '2025-01-01', date_to: '2025-01-31' })
            ).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getPageVisitStats', () => {
        it('returns page visit statistics', async () => {
            const filter = { date_from: '2025-01-01', date_to: '2025-01-31' };
            // Only return WELCOME page to avoid issues with unrecognized pages
            database.models.PageVisits.findAll.mockResolvedValue([
                { page: PAGES_TO_TRACK.WELCOME, total: 100 },
            ]);

            const result = await service.getPageVisitStats(filter);

            expect(result).toHaveProperty('total', 100);
            expect(result).toHaveProperty('pages');
            expect(Array.isArray(result.pages)).toBe(true);
        });

        it('returns zero total when no welcome page visits', async () => {
            const filter = { date_from: '2025-01-01', date_to: '2025-01-31' };
            database.models.PageVisits.findAll.mockResolvedValue([]);

            const result = await service.getPageVisitStats(filter);

            expect(result.total).toBe(0);
        });

        it('calculates percentage correctly', async () => {
            const filter = { date_from: '2025-01-01', date_to: '2025-01-31' };
            database.models.PageVisits.findAll.mockResolvedValue([
                { page: PAGES_TO_TRACK.WELCOME, total: 100 },
            ]);

            const result = await service.getPageVisitStats(filter);

            result.pages.forEach((page) => {
                expect(page).toHaveProperty('percentage');
                expect(typeof page.percentage).toBe('number');
            });
        });

        it('throws InternalServerError on failure', async () => {
            database.models.PageVisits.findAll.mockRejectedValue(new Error('DB error'));

            await expect(
                service.getPageVisitStats({ date_from: '2025-01-01', date_to: '2025-01-31' })
            ).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getAiUserMessage', () => {
        it('returns AI user message statistics', async () => {
            const filter = { date_from: '2025-01-01', date_to: '2025-01-07' };
            helper.splitDateRangeIntoChunks.mockReturnValue([
                { start: '2025-01-01', end: '2025-01-07' },
            ]);
            fireStore.get.mockResolvedValue({ data: () => ({ count: 50 }) });

            const result = await service.getAiUserMessage(filter);

            expect(helper.splitDateRangeIntoChunks).toHaveBeenCalled();
            expect(fireStore.collectionGroup).toHaveBeenCalledWith(FIRESTORE_COLLECTIONS.ROOMS_AI_MESSAGES);
            expect(result).toHaveProperty('total', 50);
            expect(result).toHaveProperty('stats');
        });

        it('aggregates counts from multiple date ranges', async () => {
            const filter = { date_from: '2025-01-01', date_to: '2025-01-14' };
            helper.splitDateRangeIntoChunks.mockReturnValue([
                { start: '2025-01-01', end: '2025-01-07' },
                { start: '2025-01-08', end: '2025-01-14' },
            ]);
            fireStore.get
                .mockResolvedValueOnce({ data: () => ({ count: 30 }) })
                .mockResolvedValueOnce({ data: () => ({ count: 20 }) });

            const result = await service.getAiUserMessage(filter);

            expect(result.total).toBe(50);
        });

        it('throws InternalServerError on failure', async () => {
            helper.splitDateRangeIntoChunks.mockReturnValue([{ start: '2025-01-01', end: '2025-01-07' }]);
            fireStore.get.mockRejectedValue(new Error('Firestore error'));

            await expect(
                service.getAiUserMessage({ date_from: '2025-01-01', date_to: '2025-01-07' })
            ).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getVisitPaymentStats', () => {
        it('returns periodic_summary by month and stats as overall up-to-date totals', async () => {
            const filter = {
                date_from: '2025-01-01',
                date_to: '2025-01-31',
                provider_id: 1,
            };

            database.models.Meetings.findAll
                .mockResolvedValueOnce([
                    { status_id: COMPLETE_STATUS_ID, total_amount_paid: 15000, total_count: 10 },
                    { status_id: INCOMPLETE_STATUS_ID, total_amount_paid: 500, total_count: 2 },
                    { status_id: UPCOMING_STATUS_ID, total_amount_paid: 0, total_count: 4 },
                    { status_id: CANCELED_STATUS_ID, total_amount_paid: 0, total_count: 3 },
                ])
                .mockResolvedValueOnce([
                    { status_id: COMPLETE_STATUS_ID, total_amount_paid: 2000, total_count: 2 },
                    { status_id: INCOMPLETE_STATUS_ID, total_amount_paid: 1000, total_count: 1 },
                    { status_id: CANCELED_STATUS_ID, total_amount_paid: 500, total_count: 1 },
                ]);

            const result = await service.getVisitPaymentStats(filter);

            expect(result).toHaveProperty('stats');
            expect(result.stats.complete).toBe(10);
            expect(result.stats.draft).toBe(2);
            expect(result.stats.upcoming).toBe(4);
            expect(result.stats.canceled).toBe(3);
            expect(result.stats.total_count).toBe(19);
            expect(result.stats.total_amount_paid).toBe(15500);

            expect(result).toHaveProperty('periodic_summary');
            expect(Array.isArray(result.periodic_summary)).toBe(true);
            expect(result.periodic_summary).toHaveLength(1);
            expect(result.periodic_summary[0].period_label).toBe('Jan');
            expect(result.periodic_summary[0].complete).toBe(2);
            expect(result.periodic_summary[0].draft).toBe(1);
            expect(result.periodic_summary[0].upcoming).toBe(0);
            expect(result.periodic_summary[0].canceled).toBe(1);
            expect(result.periodic_summary[0].total_count).toBe(4);
            expect(result.periodic_summary[0].total_amount_paid).toBe(3500);
        });

        it('returns periodic_summary by week when period is weekly', async () => {
            const filter = {
                date_from: '2025-01-01',
                date_to: '2025-01-14',
                provider_id: 1,
                period: 'weekly',
            };

            helper.splitDateRangeIntoChunks.mockReturnValue([
                { start: '2025-01-01', end: '2025-01-07' },
                { start: '2025-01-08', end: '2025-01-14' },
            ]);

            database.models.Meetings.findAll
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([
                    { status_id: COMPLETE_STATUS_ID, total_amount_paid: 1000, total_count: 1 },
                ])
                .mockResolvedValueOnce([
                    { status_id: INCOMPLETE_STATUS_ID, total_amount_paid: 500, total_count: 1 },
                ]);

            const result = await service.getVisitPaymentStats(filter);

            expect(result.periodic_summary).toHaveLength(2);
            expect(result.periodic_summary[0].period_label).toBe('Jan 01');
            expect(result.periodic_summary[0].complete).toBe(1);
            expect(result.periodic_summary[0].total_count).toBe(1);
            expect(result.periodic_summary[1].period_label).toBe('Jan 08');
            expect(result.periodic_summary[1].draft).toBe(1);
            expect(result.periodic_summary[1].total_count).toBe(1);
        });

        it('throws InternalServerError on failure', async () => {
            const filter = { date_from: '2025-01-01', date_to: '2025-01-31', provider_id: 1 };
            database.models.Meetings.findAll
                .mockResolvedValueOnce([])
                .mockRejectedValueOnce(new Error('DB error'));

            await expect(
                service.getVisitPaymentStats(filter)
            ).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getInviteStats', () => {
        it('returns overall invite stats and time series periodic_summary for monthly periods', async () => {
            const filter = {
                provider_id: 1,
                date_from: '2025-01-01',
                date_to: '2025-02-28',
                period: MONTHLY_PERIOD,
            };

            helper.splitDateRangeIntoChunks.mockReturnValue([
                { start: '2025-01-01', end: '2025-01-31' },
                { start: '2025-02-01', end: '2025-02-28' },
            ]);

            database.models.Users.findAll.mockImplementation(async (options) => {
                if (!options.where.created_at) {
                    return [
                        { type_id: 1, onboarded: 1, cnt: '50' },
                        { type_id: 1, onboarded: 0, cnt: '10' },
                        { type_id: 2, onboarded: 1, cnt: '30' },
                        { type_id: 2, onboarded: 0, cnt: '5' },
                    ];
                }
                const gte = options.where.created_at[Sequelize.Op.gte];
                const startStr = gte.toISOString().slice(0, 10);
                if (startStr === '2025-01-01') {
                    return [
                        { type_id: 1, onboarded: 1, cnt: '5' },
                        { type_id: 1, onboarded: 0, cnt: '2' },
                        { type_id: 2, onboarded: 1, cnt: '3' },
                        { type_id: 2, onboarded: 0, cnt: '1' },
                    ];
                }
                if (startStr === '2025-02-01') {
                    return [
                        { type_id: 1, onboarded: 1, cnt: '4' },
                        { type_id: 1, onboarded: 0, cnt: '1' },
                        { type_id: 2, onboarded: 1, cnt: '3' },
                        { type_id: 2, onboarded: 0, cnt: '2' },
                    ];
                }
                return [];
            });

            const result = await service.getInviteStats(filter);

            expect(result.total_invites).toBe(95);
            expect(result.onboarded.free).toBe(50);
            expect(result.onboarded.premium).toBe(30);
            expect(result.onboarded.total).toBe(80);
            expect(result.not_onboarded.free).toBe(10);
            expect(result.not_onboarded.premium).toBe(5);
            expect(result.not_onboarded.total).toBe(15);

            expect(result).toHaveProperty('periodic_summary');
            expect(Array.isArray(result.periodic_summary)).toBe(true);
            expect(result.periodic_summary).toHaveLength(2);

            const janStats = result.periodic_summary.find((p) => p.period_label === 'Jan');
            expect(janStats).toBeDefined();
            expect(janStats.total_invites).toBe(11);
            expect(janStats.onboarded.free).toBe(5);
            expect(janStats.onboarded.premium).toBe(3);
            expect(janStats.not_onboarded.free).toBe(2);
            expect(janStats.not_onboarded.premium).toBe(1);

            const febStats = result.periodic_summary.find((p) => p.period_label === 'Feb');
            expect(febStats).toBeDefined();
            expect(febStats.total_invites).toBe(10);
            expect(febStats.onboarded.free).toBe(4);
            expect(febStats.onboarded.premium).toBe(3);
            expect(febStats.not_onboarded.free).toBe(1);
            expect(febStats.not_onboarded.premium).toBe(2);
        });

        it('throws InternalServerError on failure', async () => {
            const filter = {
                provider_id: 1,
                date_from: '2025-01-01',
                date_to: '2025-01-31',
                period: MONTHLY_PERIOD,
            };
            helper.splitDateRangeIntoChunks.mockReturnValue([
                { start: '2025-01-01', end: '2025-01-31' },
            ]);
            database.models.Users.findAll.mockRejectedValueOnce(new Error('DB error'));

            await expect(service.getInviteStats(filter)).rejects.toThrow(exceptions.InternalServerError);
        });
    });
});
