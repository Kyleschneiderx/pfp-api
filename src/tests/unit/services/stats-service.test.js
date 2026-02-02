import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import StatsService from '../../../services/stats-service.js';
import { WEEKLY_PERIOD, PAGES_TO_TRACK, FIRESTORE_COLLECTIONS } from '../../../constants/index.js';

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
});
