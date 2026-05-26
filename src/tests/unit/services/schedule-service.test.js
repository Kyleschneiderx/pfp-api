import { Sequelize } from 'sequelize';
import { jest } from '@jest/globals';
import { ADMIN_ACCOUNT_TYPE_ID } from '../../../constants/index.js';
import * as exceptions from '../../../exceptions/index.js';
import ScheduleService from '../../../services/schedule-service.js';

const { Op } = Sequelize;

describe('ScheduleService', () => {
    let logger;
    let database;
    let helper;
    let service;
    let mockTransaction;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        mockTransaction = {
            commit: jest.fn().mockResolvedValue(undefined),
            rollback: jest.fn().mockResolvedValue(undefined),
            LOCK: { UPDATE: 'UPDATE' },
        };
        database = {
            query: jest.fn(),
            transaction: jest.fn().mockResolvedValue(mockTransaction),
            models: {
                Schedules: {
                    create: jest.fn(),
                    findAndCountAll: jest.fn(),
                    findOne: jest.fn(),
                    findAll: jest.fn().mockResolvedValue([]),
                    destroy: jest.fn(),
                    count: jest.fn().mockResolvedValue(0),
                },
                Users: {
                    findAll: jest.fn().mockResolvedValue([]),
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

            expect(database.transaction).toHaveBeenCalled();
            expect(database.models.Schedules.findAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { user_id: 1 },
                    transaction: mockTransaction,
                    lock: mockTransaction.LOCK.UPDATE,
                }),
            );
            expect(database.models.Schedules.create).toHaveBeenCalledWith(
                {
                    user_id: 1,
                    timezone: 'UTC',
                    description: 'Desc',
                    availabilities: [],
                    is_active: true,
                    date_start: undefined,
                    date_end: undefined,
                },
                { transaction: mockTransaction },
            );
            expect(mockTransaction.commit).toHaveBeenCalled();
            expect(result).toEqual(created);
        });

        it('throws Conflict when active schedule overlaps', async () => {
            database.models.Schedules.count.mockResolvedValue(1);

            await expect(
                service.createSchedule({
                    userId: 1,
                    timezone: 'UTC',
                    description: 'Desc',
                    availabilities: [],
                    is_active: true,
                    date_start: '2024-03-01',
                    date_end: '2024-04-30',
                }),
            ).rejects.toThrow(exceptions.Conflict);

            expect(mockTransaction.rollback).toHaveBeenCalled();
            expect(mockTransaction.commit).not.toHaveBeenCalled();
        });

        it('does not check overlap when schedule is inactive', async () => {
            const created = { id: 1 };
            database.models.Schedules.create.mockResolvedValue(created);

            await service.createSchedule({
                userId: 1,
                timezone: 'UTC',
                description: 'Desc',
                availabilities: [],
                is_active: false,
                date_start: '2024-02-01',
                date_end: '2024-02-28',
            });

            expect(database.models.Schedules.findAll).toHaveBeenCalledTimes(1);
            expect(mockTransaction.commit).toHaveBeenCalled();
        });

        it('throws InternalServerError when date bounds are invalid', async () => {
            await expect(
                service.createSchedule({
                    userId: 1,
                    timezone: 'UTC',
                    description: 'x',
                    availabilities: [],
                    date_start: '2024-02-30',
                    date_end: '2024-03-01',
                }),
            ).rejects.toThrow(exceptions.InternalServerError);

            expect(mockTransaction.rollback).toHaveBeenCalled();
        });

        it('throws InternalServerError when only date_start is set', async () => {
            await expect(
                service.createSchedule({
                    userId: 1,
                    timezone: 'UTC',
                    description: 'x',
                    availabilities: [],
                    date_start: '2024-03-01',
                }),
            ).rejects.toThrow(exceptions.InternalServerError);

            expect(mockTransaction.rollback).toHaveBeenCalled();
        });

        it('does not overlap for Jan 20–Feb 21 vs Mar 1–Apr 1', async () => {
            const created = { id: 1 };
            database.models.Schedules.create.mockResolvedValue(created);
            database.models.Schedules.count.mockResolvedValue(0);

            await service.createSchedule({
                userId: 1,
                timezone: 'UTC',
                description: 'Desc',
                availabilities: [],
                is_active: true,
                date_start: '2024-03-01',
                date_end: '2024-04-01',
            });

            expect(mockTransaction.commit).toHaveBeenCalled();
        });

        it('throws InternalServerError when create fails', async () => {
            database.models.Schedules.create.mockRejectedValue(new Error('DB error'));

            await expect(service.createSchedule({ userId: 1, timezone: 'UTC', description: 'x', availabilities: [] })).rejects.toThrow(
                exceptions.InternalServerError,
            );
            expect(mockTransaction.rollback).toHaveBeenCalled();
        });
    });

    describe('getScheduleList', () => {
        it('returns schedule list with pagination', async () => {
            const rows = [{ id: 1 }];
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows });

            const result = await service.getScheduleList({ page: 1, pageItems: 10 });

            expect(result).toEqual({ data: rows, page: 1, page_items: 10, max_page: 1 });
        });

        it('applies active and local day-window filter for non-admin', async () => {
            const rows = [{ id: 1 }];
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows });

            await service.getScheduleList({ page: 1, pageItems: 10, auth: { account_type_id: 2 } });

            const call = database.models.Schedules.findAndCountAll.mock.calls[0][0];
            expect(call.where[Op.and]).toHaveLength(2);
            expect(call.where[Op.and][0]).toEqual({ is_active: true });
            const windowWhere = call.where[Op.and][1];
            expect(windowWhere[Op.or]).toHaveLength(2);
            expect(windowWhere[Op.or][0]).toEqual({
                [Op.and]: [{ date_start: null }, { date_end: null }],
            });
            const bounded = windowWhere[Op.or][1][Op.and];
            expect(bounded).toHaveLength(2);
        });

        it('skips day-window filter for admin', async () => {
            const rows = [{ id: 1 }];
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows });

            await service.getScheduleList({
                page: 1,
                pageItems: 10,
                auth: { account_type_id: ADMIN_ACCOUNT_TYPE_ID, user_id: 99 },
            });

            const call = database.models.Schedules.findAndCountAll.mock.calls[0][0];
            expect(call.where[Op.and]).toHaveLength(1);
            expect(call.where[Op.and][0]).toEqual({ user_id: 99 });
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

            expect(helper.parseSortList).toHaveBeenCalledWith([['description', 'asc']], { id: undefined, updated_at: undefined }, database);
            expect(database.models.Schedules.findAndCountAll).toHaveBeenCalledWith(expect.objectContaining({ order: [['description', 'ASC']] }));
        });

        it('filters by state when filter.state is provided', async () => {
            const rows = [{ id: 1 }];
            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows });

            await service.getScheduleList({ page: 1, pageItems: 10, state: 'CA' });

            const call = database.models.Schedules.findAndCountAll.mock.calls[0][0];
            expect(call.include[1].where).toBeDefined();
        });

        it('filters nearby schedules, sorts by distance, and enriches provider data', async () => {
            const createSchedule = ({ id, user_id, distance_km }) => ({
                id,
                user_id,
                distance_km,
                setDataValue: jest.fn(function (key, value) {
                    this[key] = value;
                }),
            });
            const schedule = createSchedule({ id: 10, user_id: 10, distance_km: 0 });

            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows: [schedule] });
            database.models.Schedules.findAll.mockResolvedValue([schedule]);
            database.models.Users.findAll.mockResolvedValue([
                { id: 10, metadata: { provider_settings: { in_person_visit: true } }, addresses: [{ line1: '123 Main St' }] },
            ]);

            const result = await service.getScheduleList({
                page: 1,
                pageItems: 10,
                latitude: 32.7767,
                longitude: -96.797,
            });

            const call = database.models.Schedules.findAndCountAll.mock.calls[0][0];
            expect(call.include[0].association).toBe('user');
            // When location is provided, user where clause should filter for in_person_visit providers
            expect(call.include[0].where).toBeDefined();
            expect(result).toEqual({
                data: [schedule],
                page: 1,
                page_items: 10,
                max_page: 1,
            });
            expect(result.data[0].distance_km).toBe(0);
        });

        it('uses nearby provider matching instead of admin self-filter when coordinates are supplied', async () => {
            const createSchedule = ({ id, user_id }) => ({
                id,
                user_id,
                setDataValue: jest.fn(function (key, value) {
                    this[key] = value;
                }),
            });
            const nearbySchedule = createSchedule({ id: 10, user_id: 10 });

            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 1, rows: [nearbySchedule] });
            database.models.Schedules.findAll.mockResolvedValue([nearbySchedule]);
            database.models.Users.findAll.mockResolvedValue([{ id: 10, metadata: {}, addresses: [] }]);

            const result = await service.getScheduleList({
                page: 1,
                pageItems: 10,
                auth: { account_type_id: ADMIN_ACCOUNT_TYPE_ID, user_id: 999 },
                latitude: 32.7767,
                longitude: -96.797,
            });

            expect(database.models.Schedules.findAndCountAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        [Op.and]: expect.arrayContaining([{ is_active: true }]),
                    },
                }),
            );
            expect(result).toEqual({
                data: [nearbySchedule],
                page: 1,
                page_items: 10,
                max_page: 1,
            });
        });

        it('paginates nearby schedules after sorting by distance', async () => {
            const createSchedule = ({ id, user_id }) => ({
                id,
                user_id,
                setDataValue: jest.fn(function (key, value) {
                    this[key] = value;
                }),
            });
            const fartherSchedule = createSchedule({ id: 20, user_id: 20 });
            const nearerSchedule = createSchedule({ id: 10, user_id: 10 });

            database.models.Schedules.findAndCountAll.mockResolvedValue({ count: 2, rows: [nearerSchedule, fartherSchedule] });
            database.models.Schedules.findAll.mockResolvedValue([nearerSchedule, fartherSchedule]);
            database.models.Users.findAll.mockResolvedValue([
                { id: 10, metadata: {}, addresses: [] },
                { id: 20, metadata: {}, addresses: [] },
            ]);

            const result = await service.getScheduleList({
                page: 1,
                pageItems: 10,
                latitude: 32.7767,
                longitude: -96.797,
            });

            expect(result.data).toHaveLength(2);
            expect(result.data[0].id).toBe(10);
            expect(result.data[1].id).toBe(20);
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

            await expect(service.getScheduleByUserId(1)).rejects.toThrow(exceptions.InternalServerError);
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
                id: 1,
                user_id: 7,
                timezone: 'UTC',
                description: 'Old',
                availabilities: [],
                is_active: true,
                date_start: null,
                date_end: null,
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
                date_start: '2024-04-01',
                date_end: '2024-06-30',
            };

            const result = await service.updateSchedule(data);

            expect(schedule.timezone).toBe('PST');
            expect(schedule.description).toBe('New');
            expect(schedule.availabilities).toEqual([{ day: 1 }]);
            expect(schedule.is_active).toBe(false);
            expect(schedule.date_start).toBe('2024-04-01');
            expect(schedule.date_end).toBe('2024-06-30');
            expect(schedule.save).toHaveBeenCalledWith({ transaction: mockTransaction });
            expect(mockTransaction.commit).toHaveBeenCalled();
            expect(result).toEqual(schedule);
        });

        it('throws Conflict when updated active bounds overlap another row', async () => {
            const schedule = {
                id: 1,
                user_id: 7,
                timezone: 'UTC',
                description: 'Old',
                availabilities: [],
                is_active: true,
                date_start: null,
                date_end: null,
                save: jest.fn(),
                reload: jest.fn(),
                dataValues: {},
            };
            database.models.Schedules.findOne.mockResolvedValue(schedule);
            database.models.Schedules.count.mockResolvedValue(1);

            await expect(
                service.updateSchedule({
                    id: 1,
                    date_start: '2024-06-01',
                    date_end: '2024-08-31',
                }),
            ).rejects.toThrow(exceptions.Conflict);

            expect(mockTransaction.rollback).toHaveBeenCalled();
            expect(schedule.save).not.toHaveBeenCalled();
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
