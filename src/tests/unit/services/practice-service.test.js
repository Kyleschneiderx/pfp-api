import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import PracticeService from '../../../services/practice-service.js';

describe('PracticeService', () => {
    let logger;
    let database;
    let password;
    let helper;
    let queryBuilder;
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
                Practices: { create: jest.fn(), findAll: jest.fn(), findAndCountAll: jest.fn() },
            },
        };
        password = {};
        helper = { parseSortList: jest.fn().mockReturnValue([['id', 'DESC']]) };
        queryBuilder = {
            init: jest.fn().mockReturnThis(),
            allowedInclude: () => ({}),
            allowedFilter: () => ({}),
            allowedSearch: () => ({}),
            allowedPaginate: () => ({}),
            paginateResult: (x) => x,
        };
        service = new PracticeService({ logger, database, password, helper, queryBuilder });
    });

    describe('create', () => {
        it('creates practice with stringified photo and commits', async () => {
            const data = { name: 'Clinic', bio: 'Bio', npi: '123', license: [], photo: { url: 'x' } };
            const created = { id: 1, name: 'Clinic' };
            database.models.Practices.create.mockResolvedValue(created);

            const result = await service.create(data);

            expect(database.models.Practices.create).toHaveBeenCalledWith({ ...data, photo: '{"url":"x"}' }, expect.any(Object));
            expect(result).toEqual(created);
        });

        it('rolls back and throws when create fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            database.models.Practices.create.mockRejectedValue(new Error('DB error'));

            await expect(service.create({ name: 'x' })).rejects.toThrow(exceptions.InternalServerError);
            expect(t.rollback).toHaveBeenCalled();
        });
    });

    describe('update', () => {
        it('updates provider and commits', async () => {
            const provider = { update: jest.fn().mockResolvedValue(undefined) };
            const data = { name: 'New Name', photo: { url: 'y' } };

            const result = await service.update(provider, data);

            expect(provider.update).toHaveBeenCalledWith({ ...data, photo: '{"url":"y"}' }, expect.any(Object));
            expect(result).toBe(provider);
        });

        it('rolls back and throws when update fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            const provider = { update: jest.fn().mockRejectedValue(new Error('err')) };

            await expect(service.update(provider, { name: 'x' })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getAll', () => {
        it('returns practices', async () => {
            const rows = [{ id: 1, name: 'Clinic' }];
            database.models.Practices.findAll.mockResolvedValue(rows);

            const result = await service.getAll({});

            expect(result).toEqual(rows);
        });

        it('throws InternalServerError when findAll fails', async () => {
            database.models.Practices.findAll.mockRejectedValue(new Error('DB error'));

            await expect(service.getAll({})).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('list', () => {
        it('returns paginated list', async () => {
            const list = { count: 1, rows: [{ id: 1 }] };
            database.models.Practices.findAndCountAll.mockResolvedValue(list);
            queryBuilder.paginateResult = jest.fn((x) => x);

            const result = await service.list({});

            expect(result).toEqual(list);
        });

        it('throws InternalServerError when findAndCountAll fails', async () => {
            database.models.Practices.findAndCountAll.mockRejectedValue(new Error('DB error'));

            await expect(service.list({})).rejects.toThrow(exceptions.InternalServerError);
        });

        it('uses parseSortList when filter.sort is provided', async () => {
            const list = { count: 1, rows: [{ id: 1 }] };
            database.models.Practices.findAndCountAll.mockResolvedValue(list);
            helper.parseSortList.mockReturnValue([['name', 'ASC']]);

            await service.list({ sort: [['name', 'asc']] });

            expect(helper.parseSortList).toHaveBeenCalledWith(
                [['name', 'asc']],
                { id: undefined, name: undefined },
                database,
            );
        });
    });
});
