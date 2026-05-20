import { jest } from '@jest/globals';
import { Op } from 'sequelize';
import * as exceptions from '../../../exceptions/index.js';
import CustomFormService from '../../../services/custom-form-service.js';

describe('CustomFormService', () => {
    let logger;
    let database;
    let queryBuilder;
    let helper;
    let customFilter;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            transaction: jest.fn().mockResolvedValue({
                commit: jest.fn().mockResolvedValue(undefined),
                rollback: jest.fn().mockResolvedValue(undefined),
            }),
            models: {
                CustomForms: {
                    create: jest.fn(),
                    findByPk: jest.fn(),
                    findAndCountAll: jest.fn(),
                },
            },
        };
        queryBuilder = {
            init: jest.fn().mockReturnThis(),
            allowedFilter: () => ({}),
            allowedSearch: () => ({}),
            allowedPaginate: () => ({}),
            allowedSort: () => ({}),
            paginateResult: (x) => x,
        };
        helper = {};
        customFilter = {
            providerScope: jest.fn().mockReturnValue({}),
        };
        service = new CustomFormService({ logger, database, queryBuilder, helper, customFilter });
    });

    describe('create', () => {
        it('persists provider_id when provided', async () => {
            const data = { schema: { fields: [] }, provider_id: 42 };
            database.models.CustomForms.create.mockResolvedValue({ id: 1, provider_id: 42 });

            await service.create(data);

            expect(database.models.CustomForms.create).toHaveBeenCalledWith(expect.objectContaining({ provider_id: 42 }), expect.any(Object));
        });

        it('creates custom form with generated identifier and ensures question ids', async () => {
            const data = { name: 'Test Form', schema: { fields: [{ type: 'Input', label: 'Name' }] } };
            const created = { id: 1, identifier: '018f0a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b', name: 'Test Form', version: 1 };
            database.models.CustomForms.create.mockImplementation((payload) => {
                expect(payload).toHaveProperty('identifier');
                expect(payload.identifier).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
                expect(payload.schema.fields[0]).toHaveProperty('id');
                return Promise.resolve({ ...created, ...payload });
            });

            const result = await service.create(data);

            expect(database.models.CustomForms.create).toHaveBeenCalled();
            expect(result.name).toBe('Test Form');
            expect(result.version).toBe(1);
        });

        it('rolls back and throws when create fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            database.models.CustomForms.create.mockRejectedValue(new Error('DB error'));

            await expect(service.create({ schema: { fields: [] } })).rejects.toThrow(exceptions.InternalServerError);
            expect(t.rollback).toHaveBeenCalled();
        });
    });

    describe('update', () => {
        it('updates name and commits', async () => {
            const customForm = { update: jest.fn().mockResolvedValue(undefined), version: 1 };
            const data = { name: 'Updated Name' };

            const result = await service.update(customForm, data);

            expect(customForm.update).toHaveBeenCalledWith({ name: 'Updated Name' }, expect.any(Object));
            expect(result).toBe(customForm);
        });

        it('increments version when schema is updated', async () => {
            const customForm = { update: jest.fn().mockResolvedValue(undefined), version: 2 };
            const data = { schema: { fields: [{ type: 'Input', label: 'New' }] } };

            await service.update(customForm, data);

            expect(customForm.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    schema: expect.any(Object),
                    version: 3,
                }),
                expect.any(Object),
            );
        });

        it('rolls back and throws when update fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            const customForm = { update: jest.fn().mockRejectedValue(new Error('err')) };

            await expect(service.update(customForm, { name: 'x' })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getByPk', () => {
        it('returns custom form when found', async () => {
            const customForm = { id: 1, identifier: 'uuid-here', name: 'Test' };
            database.models.CustomForms.findByPk.mockResolvedValue(customForm);

            const result = await service.getByPk(1);

            expect(result).toEqual(customForm);
        });

        it('throws NotFound when not found', async () => {
            database.models.CustomForms.findByPk.mockResolvedValue(null);

            await expect(service.getByPk(999)).rejects.toThrow(exceptions.NotFound);
        });
    });

    describe('remove', () => {
        it('destroys custom form and commits', async () => {
            const customForm = { destroy: jest.fn().mockResolvedValue(undefined) };

            await service.remove(customForm);

            expect(customForm.destroy).toHaveBeenCalled();
        });

        it('rolls back and throws when destroy fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            const customForm = { destroy: jest.fn().mockRejectedValue(new Error('err')) };

            await expect(service.remove(customForm)).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('list', () => {
        it('applies providerScope when auth is passed', async () => {
            const auth = { user_id: 5, roles: ['provider'] };
            customFilter.providerScope.mockReturnValue({ provider_id: 5 });
            database.models.CustomForms.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

            await service.list({ auth });

            expect(customFilter.providerScope).toHaveBeenCalledWith(auth);
            expect(database.models.CustomForms.findAndCountAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({ provider_id: 5 }),
                }),
            );
        });

        it('returns paginated list', async () => {
            const list = { count: 1, rows: [{ id: 1 }] };
            database.models.CustomForms.findAndCountAll.mockResolvedValue(list);

            const result = await service.list({});

            expect(result).toEqual(list);
        });

        it('filters provider-owned content when is_own is true', async () => {
            database.models.CustomForms.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

            await service.list({ is_own: true });

            expect(database.models.CustomForms.findAndCountAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        provider_id: { [Op.ne]: null },
                    }),
                }),
            );
        });

        it('filters public content when is_own is false', async () => {
            database.models.CustomForms.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

            await service.list({ is_own: false });

            expect(database.models.CustomForms.findAndCountAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        provider_id: null,
                    }),
                }),
            );
        });

        it('does not apply is_own filter when undefined', async () => {
            database.models.CustomForms.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

            await service.list({});

            const { where } = database.models.CustomForms.findAndCountAll.mock.calls[0][0];
            expect(where.provider_id).toBeUndefined();
        });

        it('throws InternalServerError when findAndCountAll fails', async () => {
            database.models.CustomForms.findAndCountAll.mockRejectedValue(new Error('DB error'));

            await expect(service.list({})).rejects.toThrow(exceptions.InternalServerError);
        });
    });
});
