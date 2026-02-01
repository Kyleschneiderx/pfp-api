import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import ScheduleService from '../../../services/schedule-service.js';

describe('ScheduleService', () => {
    let logger;
    let database;
    let helper;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                Schedules: {
                    create: jest.fn(),
                    findAndCountAll: jest.fn(),
                    findOne: jest.fn(),
                    destroy: jest.fn(),
                    count: jest.fn(),
                },
            },
        };
        database.models.Schedules.scope = jest.fn().mockReturnValue(database.models.Schedules);
        helper = { parseSortList: jest.fn().mockReturnValue([['id', 'DESC']]) };
        service = new ScheduleService({ logger, database, helper });
    });

    describe('createSchedule', () => {
        it('creates schedule', async () => {
            const data = {
                userId: 1,
                timezone: 'UTC',
                description: 'Desc',
                availabilities: [],
                is_active: true,
            };
            const created = { id: 1, ...data };
            database.models.Schedules.create.mockResolvedValue(created);

            const result = await service.createSchedule(data);

            expect(database.models.Schedules.create).toHaveBeenCalledWith({
                user_id: 1,
                timezone: 'UTC',
                description: 'Desc',
                availabilities: [],
                is_active: true,
            });
            expect(result).toEqual(created);
        });

        it('throws InternalServerError when create fails', async () => {
            database.models.Schedules.create.mockRejectedValue(new Error('DB error'));

            await expect(service.createSchedule({ userId: 1 })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getScheduleList', () => {
        it('returns schedule list with pagination', async () => {
            const rows = [{ id: 1 }];
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows });

            const result = await service.getScheduleList({ page: 1, pageItems: 10 });

            expect(result).toEqual({ data: rows, page: 1, page_items: 10, max_page: 1 });
        });

        it('throws NotFound when no rows', async () => {
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

            await expect(service.getScheduleList({ page: 1, pageItems: 10 })).rejects.toThrow(exceptions.NotFound);
        });

        it('throws InternalServerError when findAndCountAll fails', async () => {
            database.models.Schedules.findAndCountAll.mockRejectedValue(new Error('DB error'));

            await expect(service.getScheduleList({ page: 1, pageItems: 10 })).rejects.toThrow(exceptions.InternalServerError);
        });

        it('uses parseSortList when filter.sort is provided', async () => {
            const rows = [{ id: 1 }];
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows });
            helper.parseSortList.mockReturnValue([['description', 'ASC']]);

            await service.getScheduleList({ page: 1, pageItems: 10, sort: [['description', 'asc']] });

            expect(helper.parseSortList).toHaveBeenCalledWith(
                [['description', 'asc']],
                { id: undefined },
                database,
            );
            expect(database.models.Schedules.findAndCountAll).toHaveBeenCalledWith(
                expect.objectContaining({ order: [['description', 'ASC']] }),
            );
        });

        it('filters by state when filter.state is provided', async () => {
            const rows = [{ id: 1 }];
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows });

            await service.getScheduleList({ page: 1, pageItems: 10, state: 'CA' });

            const call = database.models.Schedules.findAndCountAll.mock.calls[0][0];
            expect(call.include[1].where).toBeDefined();
        });
    });

    describe('getScheduleById', () => {
        it('returns schedule when found', async () => {
            const schedule = { id: 1 };
            database.models.Schedules.findOne.mockResolvedValue(schedule);

            const result = await service.getScheduleById(1);

            expect(database.models.Schedules.scope).toHaveBeenCalledWith(['withProfile']);
            expect(result).toEqual(schedule);
        });

        it('throws InternalServerError when findOne fails', async () => {
            database.models.Schedules.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.getScheduleById(1)).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getScheduleByUserId', () => {
        it('returns schedule when found', async () => {
            const schedule = { id: 1, user_id: 5 };
            database.models.Schedules.findOne.mockResolvedValue(schedule);

            const result = await service.getScheduleByUserId(5);

            expect(result).toEqual(schedule);
        });

        it('throws InternalServerError when findOne fails', async () => {
            database.models.Schedules.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.getScheduleByUserId(5)).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('removeSchedule', () => {
        it('destroys schedule and returns result', async () => {
            database.models.Schedules.destroy.mockResolvedValue(1);

            const result = await service.removeSchedule(1);

            expect(database.models.Schedules.destroy).toHaveBeenCalledWith({ where: { id: 1 } });
            expect(result).toBe(1);
        });

        it('throws InternalServerError when destroy fails', async () => {
            database.models.Schedules.destroy.mockRejectedValue(new Error('DB error'));

            await expect(service.removeSchedule(1)).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('updateSchedule', () => {
        it('updates and returns schedule', async () => {
            const schedule = {
                timezone: 'UTC',
                description: 'Old',
                availabilities: [],
                is_active: true,
                save: jest.fn().mockResolvedValue(undefined),
                reload: jest.fn().mockResolvedValue(undefined),
                dataValues: { deleted_at: 'x' },
            };
            database.models.Schedules.findOne.mockResolvedValue(schedule);
            const data = {
                id: 1,
                timezone: 'PST',
                description: 'New',
                availabilities: [{ day: 1 }],
                is_active: false,
            };

            const result = await service.updateSchedule(data);

            expect(schedule.timezone).toBe('PST');
            expect(schedule.description).toBe('New');
            expect(schedule.availabilities).toEqual([{ day: 1 }]);
            expect(schedule.is_active).toBe(false);
            expect(schedule.save).toHaveBeenCalled();
        });

        it('throws InternalServerError when schedule not found', async () => {
            database.models.Schedules.findOne.mockResolvedValue(null);

            await expect(service.updateSchedule({ id: 1 })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('isScheduleExistById', () => {
        it('returns true when count > 0', async () => {
            database.models.Schedules.count.mockResolvedValue(1);

            const result = await service.isScheduleExistById(1);

            expect(result).toBe(true);
        });

        it('returns false when count is 0', async () => {
            database.models.Schedules.count.mockResolvedValue(0);

            const result = await service.isScheduleExistById(1);

            expect(result).toBe(false);
        });

        it('throws InternalServerError when count fails', async () => {
            database.models.Schedules.count.mockRejectedValue(new Error('DB error'));

            await expect(service.isScheduleExistById(1)).rejects.toThrow(exceptions.InternalServerError);
        });
    });
});
