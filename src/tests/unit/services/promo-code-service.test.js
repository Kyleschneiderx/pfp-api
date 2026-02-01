import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import PromoCodeService from '../../../services/promo-code-service.js';

describe('PromoCodeService', () => {
    let logger;
    let database;
    let password;
    let helper;
    let queryBuilder;
    let service;
    let transaction;

    beforeEach(() => {
        jest.clearAllMocks();
        transaction = {
            commit: jest.fn().mockResolvedValue(undefined),
            rollback: jest.fn().mockResolvedValue(undefined),
            LOCK: { UPDATE: 'UPDATE' },
        };
        logger = { error: jest.fn() };
        database = {
            transaction: jest.fn().mockResolvedValue(transaction),
            models: {
                PromoCodes: {
                    create: jest.fn(),
                    count: jest.fn(),
                    findOne: jest.fn(),
                    findAndCountAll: jest.fn(),
                },
                UserPromoCodes: {
                    bulkCreate: jest.fn(),
                    findOne: jest.fn(),
                    findAndCountAll: jest.fn(),
                },
            },
        };
        password = {};
        helper = { generatePromoCode: jest.fn().mockReturnValue('TESTCODE') };
        queryBuilder = {
            init: jest.fn().mockReturnThis(),
            allowedInclude: jest.fn().mockReturnValue({}),
            allowedFilter: jest.fn().mockReturnValue({}),
            allowedSearch: jest.fn().mockReturnValue({}),
            allowedPaginate: jest.fn().mockReturnValue({}),
            allowedSort: jest.fn().mockReturnValue({}),
            paginateResult: jest.fn((x) => x),
        };
        service = new PromoCodeService({ logger, database, password, helper, queryBuilder });
    });

    describe('create', () => {
        it('creates promo code with provided code and commits', async () => {
            const data = { code: 'mycode', times_to_claim: 10, voucher_to_generate: 5 };
            const created = { id: 1, code: 'MYCODE' };
            database.models.PromoCodes.create.mockResolvedValue(created);

            const result = await service.create(data);

            expect(database.models.PromoCodes.create).toHaveBeenCalledWith(
                { ...data, code: 'MYCODE' },
                expect.objectContaining({ transaction })
            );
            expect(transaction.commit).toHaveBeenCalled();
            expect(result).toEqual(created);
        });

        it('generates code when not provided', async () => {
            const data = { times_to_claim: 10, voucher_to_generate: 5 };
            database.models.PromoCodes.count.mockResolvedValue(0);
            database.models.PromoCodes.create.mockResolvedValue({ id: 1, code: 'TESTCODE' });

            await service.create(data);

            expect(helper.generatePromoCode).toHaveBeenCalled();
            expect(database.models.PromoCodes.create).toHaveBeenCalledWith(
                expect.objectContaining({ code: 'TESTCODE' }),
                expect.any(Object)
            );
        });

        it('regenerates code if already exists', async () => {
            const data = { times_to_claim: 10, voucher_to_generate: 5 };
            database.models.PromoCodes.count
                .mockResolvedValueOnce(1)
                .mockResolvedValueOnce(0);
            helper.generatePromoCode
                .mockReturnValueOnce('EXISTS')
                .mockReturnValueOnce('UNIQUE');
            database.models.PromoCodes.create.mockResolvedValue({ id: 1, code: 'UNIQUE' });

            await service.create(data);

            expect(helper.generatePromoCode).toHaveBeenCalledTimes(2);
        });

        it('rolls back and throws on error', async () => {
            database.models.PromoCodes.create.mockRejectedValue(new Error('DB error'));

            await expect(service.create({ code: 'TEST' })).rejects.toThrow(exceptions.InternalServerError);
            expect(transaction.rollback).toHaveBeenCalled();
        });
    });

    describe('claim', () => {
        it('claims promo code and creates vouchers', async () => {
            const data = { user_id: 1, code: 'PROMO123' };
            const promoCode = {
                id: 10,
                voucher_to_generate: 3,
                percent_off: 20,
                expires_at: null,
                increment: jest.fn().mockResolvedValue(undefined),
            };
            const vouchers = [{ id: 1 }, { id: 2 }, { id: 3 }];

            database.models.PromoCodes.findOne.mockResolvedValue(promoCode);
            database.models.UserPromoCodes.findOne.mockResolvedValue(null);
            database.models.UserPromoCodes.bulkCreate.mockResolvedValue(vouchers);

            const result = await service.claim(data);

            expect(database.models.PromoCodes.findOne).toHaveBeenCalledWith({
                where: { code: 'PROMO123' },
                transaction,
                lock: 'UPDATE',
            });
            expect(database.models.UserPromoCodes.bulkCreate).toHaveBeenCalled();
            expect(promoCode.increment).toHaveBeenCalledWith('total_claimed', { transaction });
            expect(transaction.commit).toHaveBeenCalled();
            expect(result).toEqual(vouchers);
        });

        it('increments claim batch for existing claims', async () => {
            const data = { user_id: 1, code: 'PROMO' };
            const promoCode = {
                id: 10,
                voucher_to_generate: 1,
                percent_off: 10,
                expires_at: null,
                increment: jest.fn(),
            };
            const lastBatch = { claim_batch: 2 };

            database.models.PromoCodes.findOne.mockResolvedValue(promoCode);
            database.models.UserPromoCodes.findOne.mockResolvedValue(lastBatch);
            database.models.UserPromoCodes.bulkCreate.mockResolvedValue([{ id: 1 }]);

            await service.claim(data);

            expect(database.models.UserPromoCodes.bulkCreate).toHaveBeenCalledWith(
                expect.arrayContaining([
                    expect.objectContaining({ claim_batch: 3 }),
                ]),
                expect.any(Object)
            );
        });

        it('rolls back and throws on error', async () => {
            database.models.PromoCodes.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.claim({ user_id: 1, code: 'X' })).rejects.toThrow(exceptions.InternalServerError);
            expect(transaction.rollback).toHaveBeenCalled();
        });
    });

    describe('list', () => {
        it('returns paginated promo codes', async () => {
            const list = { count: 2, rows: [{ id: 1 }, { id: 2 }] };
            database.models.PromoCodes.findAndCountAll.mockResolvedValue(list);

            const result = await service.list({});

            expect(queryBuilder.init).toHaveBeenCalled();
            expect(result).toEqual(list);
        });

        it('throws InternalServerError on failure', async () => {
            database.models.PromoCodes.findAndCountAll.mockRejectedValue(new Error('DB error'));

            await expect(service.list({})).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('listVouchers', () => {
        it('returns paginated vouchers', async () => {
            const list = { count: 1, rows: [{ id: 1 }] };
            database.models.UserPromoCodes.findAndCountAll.mockResolvedValue(list);

            const result = await service.listVouchers({});

            expect(queryBuilder.init).toHaveBeenCalled();
            expect(result).toEqual(list);
        });

        it('throws InternalServerError on failure', async () => {
            database.models.UserPromoCodes.findAndCountAll.mockRejectedValue(new Error('DB error'));

            await expect(service.listVouchers({})).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('update', () => {
        it('updates promo code with provided code', async () => {
            const promoCode = { update: jest.fn().mockResolvedValue(undefined) };
            const data = { code: 'newcode', times_to_claim: 20 };

            const result = await service.update(promoCode, data);

            expect(promoCode.update).toHaveBeenCalledWith({ ...data, code: 'NEWCODE' });
            expect(transaction.commit).toHaveBeenCalled();
            expect(result).toBe(promoCode);
        });

        it('generates code when not provided', async () => {
            const promoCode = { update: jest.fn().mockResolvedValue(undefined) };
            database.models.PromoCodes.count.mockResolvedValue(0);

            await service.update(promoCode, { times_to_claim: 5 });

            expect(helper.generatePromoCode).toHaveBeenCalled();
            expect(promoCode.update).toHaveBeenCalledWith(
                expect.objectContaining({ code: 'TESTCODE' })
            );
        });

        it('rolls back and throws on error', async () => {
            const promoCode = { update: jest.fn() };
            transaction.commit.mockRejectedValue(new Error('commit error'));

            await expect(service.update(promoCode, { code: 'X' })).rejects.toThrow(exceptions.InternalServerError);
            expect(transaction.rollback).toHaveBeenCalled();
        });
    });
});
