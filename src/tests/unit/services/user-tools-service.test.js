import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import UserToolsService from '../../../services/user-tools-service.js';

describe('UserToolsService', () => {
    let logger;
    let database;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                UserTools: {
                    findOne: jest.fn(),
                    create: jest.fn(),
                },
            },
        };
        service = new UserToolsService({ logger, database });
    });

    describe('get', () => {
        it('returns existing record when found', async () => {
            const record = { id: 1, user_id: 5, bladder_diary_enabled: true };
            database.models.UserTools.findOne.mockResolvedValue(record);

            const result = await service.get(5);

            expect(database.models.UserTools.findOne).toHaveBeenCalledWith({ where: { user_id: 5 } });
            expect(result).toEqual(record);
            expect(database.models.UserTools.create).not.toHaveBeenCalled();
        });

        it('creates and returns default record when not found', async () => {
            database.models.UserTools.findOne.mockResolvedValue(null);
            const created = { id: 1, user_id: 5, bladder_diary_enabled: false, bowel_diary_enabled: false };
            database.models.UserTools.create.mockResolvedValue(created);

            const result = await service.get(5);

            expect(database.models.UserTools.create).toHaveBeenCalledWith({
                user_id: 5,
                bladder_diary_enabled: false,
                bowel_diary_enabled: false,
            });
            expect(result).toEqual(created);
        });

        it('throws InternalServerError when findOne throws', async () => {
            database.models.UserTools.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.get(5)).rejects.toThrow(exceptions.InternalServerError);
            await expect(service.get(5)).rejects.toThrow('Failed to get user tools');
        });

        it('throws InternalServerError when create throws on missing record', async () => {
            database.models.UserTools.findOne.mockResolvedValue(null);
            database.models.UserTools.create.mockRejectedValue(new Error('DB error'));

            await expect(service.get(5)).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('upsert', () => {
        it('updates and returns { record, created: false } when existing', async () => {
            const existing = { id: 1, user_id: 5, update: jest.fn(), reload: jest.fn() };
            existing.update.mockResolvedValue(undefined);
            existing.reload.mockResolvedValue({ ...existing, bladder_diary_enabled: true });
            database.models.UserTools.findOne.mockResolvedValue(existing);

            const result = await service.upsert({ user_id: 5, bladder_diary_enabled: true });

            expect(result.created).toBe(false);
            expect(result.record).toBeDefined();
            expect(database.models.UserTools.create).not.toHaveBeenCalled();
        });

        it('creates and returns { record, created: true } when not existing', async () => {
            database.models.UserTools.findOne.mockResolvedValue(null);
            const created = { id: 1, user_id: 5, bladder_diary_enabled: true };
            database.models.UserTools.create.mockResolvedValue(created);

            const result = await service.upsert({ user_id: 5, bladder_diary_enabled: true });

            expect(result.created).toBe(true);
            expect(result.record).toEqual(created);
        });

        it('throws InternalServerError when upsert fails', async () => {
            database.models.UserTools.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.upsert({ user_id: 5 })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('create', () => {
        it('creates record with provided data', async () => {
            const created = { id: 1, user_id: 5, bladder_diary_enabled: true, bowel_diary_enabled: false };
            database.models.UserTools.create.mockResolvedValue(created);

            const result = await service.create({ user_id: 5, bladder_diary_enabled: true });

            expect(database.models.UserTools.create).toHaveBeenCalledWith({
                user_id: 5,
                bladder_diary_enabled: true,
                bowel_diary_enabled: false,
            });
            expect(result).toEqual(created);
        });

        it('uses false for undefined boolean fields', async () => {
            database.models.UserTools.create.mockResolvedValue({});

            await service.create({ user_id: 5 });

            expect(database.models.UserTools.create).toHaveBeenCalledWith({
                user_id: 5,
                bladder_diary_enabled: false,
                bowel_diary_enabled: false,
            });
        });

        it('throws InternalServerError when create throws synchronously', async () => {
            database.models.UserTools.create.mockImplementation(() => {
                throw new Error('DB error');
            });

            await expect(service.create({ user_id: 5 })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('update', () => {
        it('updates only provided fields and reloads', async () => {
            const record = { id: 1, update: jest.fn(), reload: jest.fn() };
            record.update.mockResolvedValue(undefined);
            record.reload.mockResolvedValue({ ...record, bladder_diary_enabled: true });

            const result = await service.update(record, { bladder_diary_enabled: true });

            expect(record.update).toHaveBeenCalledWith({ bladder_diary_enabled: true });
            expect(record.reload).toHaveBeenCalled();
            expect(result).toBeDefined();
        });

        it('updates time_slots when provided', async () => {
            const record = { id: 1, update: jest.fn(), reload: jest.fn() };
            record.update.mockResolvedValue(undefined);
            record.reload.mockResolvedValue(record);

            await service.update(record, { bladder_diary_enabled: true, bowel_diary_enabled: false });

            expect(record.update).toHaveBeenCalledWith({
                bladder_diary_enabled: true,
                bowel_diary_enabled: false,
            });
        });

        it('ignores undefined fields', async () => {
            const record = { id: 1, update: jest.fn(), reload: jest.fn() };
            record.update.mockResolvedValue(undefined);
            record.reload.mockResolvedValue(record);

            await service.update(record, {});

            expect(record.update).toHaveBeenCalledWith({});
        });

        it('throws InternalServerError when update throws', async () => {
            const record = { update: jest.fn().mockRejectedValue(new Error('DB error')), reload: jest.fn() };

            await expect(service.update(record, { bladder_diary_enabled: true })).rejects.toThrow(exceptions.InternalServerError);
        });
    });
});
