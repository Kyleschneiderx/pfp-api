import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import BladderDiaryService from '../../../services/bladder-diary-service.js';

describe('BladderDiaryService', () => {
    let logger;
    let database;
    let keyManager;
    let queryBuilder;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                BladderDiaryEntries: { create: jest.fn(), findOne: jest.fn(), findAndCountAll: jest.fn() },
            },
        };
        keyManager = {
            getActiveKey: jest.fn().mockReturnValue({ keyId: 'k1', key: 'key' }),
            encrypt: jest.fn().mockReturnValue({ ciphertext: 'enc', iv: 'iv', tag: 'tag' }),
        };
        queryBuilder = {
            init: jest.fn().mockReturnThis(),
            allowedFilter: () => ({}),
            allowedSort: () => ({}),
            allowedPaginate: () => ({}),
            paginateResult: ({ count, rows }) => ({ data: rows, page: 1, page_items: 50, max_page: 1 }),
        };
        service = new BladderDiaryService({ logger, database, keyManager, queryBuilder });
    });

    describe('create', () => {
        it('creates entry with encrypted time_slots', async () => {
            const data = {
                user_id: 1,
                diary_date: '2025-01-01',
                time_slots: [{ slot: 1 }],
                pads_used: 2,
                diapers_used: 1,
            };
            const created = { id: 1, ...data };
            database.models.BladderDiaryEntries.create.mockResolvedValue(created);

            const result = await service.create(data);

            expect(keyManager.getActiveKey).toHaveBeenCalled();
            expect(keyManager.encrypt).toHaveBeenCalledWith('key', expect.any(Buffer));
            expect(database.models.BladderDiaryEntries.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    user_id: 1,
                    diary_date: '2025-01-01',
                    time_slots: 'enc',
                    pads_used: 2,
                    diapers_used: 1,
                    encrypt_meta: expect.objectContaining({
                        time_slots: { kid: 'k1', iv: 'iv', tag: 'tag' },
                    }),
                }),
            );
            expect(result).toEqual(created);
        });

        it('uses empty array when time_slots not array', async () => {
            const data = { user_id: 1, diary_date: '2025-01-01' };
            database.models.BladderDiaryEntries.create.mockResolvedValue({});

            await service.create(data);

            expect(keyManager.encrypt).toHaveBeenCalledWith('key', Buffer.from(JSON.stringify([]), 'utf8'));
        });

        it('uses null for undefined pads_used and diapers_used', async () => {
            const data = { user_id: 1, diary_date: '2025-01-01', time_slots: [] };
            database.models.BladderDiaryEntries.create.mockResolvedValue({});

            await service.create(data);

            expect(database.models.BladderDiaryEntries.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    pads_used: null,
                    diapers_used: null,
                }),
            );
        });

        it('throws InternalServerError when create fails', async () => {
            database.models.BladderDiaryEntries.create.mockRejectedValue(new Error('DB error'));

            await expect(service.create({ user_id: 1, diary_date: '2025-01-01' })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('upsert', () => {
        it('updates and returns { record, created: false } when existing', async () => {
            const existing = { id: 1, update: jest.fn(), reload: jest.fn(), encrypt_meta: {} };
            existing.update.mockResolvedValue(undefined);
            existing.reload.mockResolvedValue(existing);
            database.models.BladderDiaryEntries.findOne.mockResolvedValue(existing);

            const result = await service.upsert({
                user_id: 1,
                diary_date: '2025-01-01',
                pads_used: 3,
            });

            expect(result.created).toBe(false);
            expect(database.models.BladderDiaryEntries.create).not.toHaveBeenCalled();
        });

        it('creates and returns { record, created: true } when not existing', async () => {
            database.models.BladderDiaryEntries.findOne.mockResolvedValue(null);
            const created = { id: 1 };
            database.models.BladderDiaryEntries.create.mockResolvedValue(created);

            const result = await service.upsert({ user_id: 1, diary_date: '2025-01-01' });

            expect(result.created).toBe(true);
            expect(result.record).toEqual(created);
        });

        it('throws InternalServerError when upsert fails', async () => {
            database.models.BladderDiaryEntries.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.upsert({ user_id: 1, diary_date: '2025-01-01' })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('list', () => {
        it('returns paginated list and calls decryptData on rows with encrypt_meta', async () => {
            const row = { id: 1, encrypt_meta: { time_slots: {} }, decryptData: jest.fn() };
            const list = { count: 1, rows: [row] };
            database.models.BladderDiaryEntries.findAndCountAll.mockResolvedValue(list);

            const result = await service.list({ user_id: 1 });

            expect(result.data).toHaveLength(1);
            expect(row.decryptData).toHaveBeenCalled();
        });

        it('skips decryptData when row has no encrypt_meta.time_slots', async () => {
            const row = { id: 1, decryptData: jest.fn() };
            database.models.BladderDiaryEntries.findAndCountAll.mockResolvedValue({ count: 1, rows: [row] });

            await service.list({ user_id: 1 });

            expect(row.decryptData).not.toHaveBeenCalled();
        });

        it('throws InternalServerError when findAndCountAll fails', async () => {
            database.models.BladderDiaryEntries.findAndCountAll.mockRejectedValue(new Error('DB error'));

            await expect(service.list({ user_id: 1 })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('update', () => {
        it('updates record and encrypts time_slots when provided', async () => {
            const record = {
                id: 1,
                encrypt_meta: {},
                update: jest.fn().mockImplementation(function (updates) {
                    Object.assign(this, updates);
                    return Promise.resolve();
                }),
                reload: jest.fn().mockImplementation(function () {
                    this.encrypt_meta = { time_slots: {} };
                    return Promise.resolve(this);
                }),
                decryptData: jest.fn(),
            };
            const data = {
                diary_date: '2025-01-02',
                pads_used: 2,
                diapers_used: 1,
                time_slots: [{ slot: 2 }],
            };

            await service.update(record, data);

            expect(keyManager.encrypt).toHaveBeenCalled();
            expect(record.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    diary_date: '2025-01-02',
                    pads_used: 2,
                    diapers_used: 1,
                    time_slots: 'enc',
                }),
            );
            expect(record.decryptData).toHaveBeenCalled();
        });

        it('updates without time_slots when not provided', async () => {
            const record = {
                encrypt_meta: {},
                update: jest.fn().mockResolvedValue(undefined),
                reload: jest.fn().mockResolvedValue(undefined),
                decryptData: jest.fn(),
            };

            await service.update(record, { diary_date: '2025-01-02' });

            expect(keyManager.encrypt).not.toHaveBeenCalled();
            expect(record.update).toHaveBeenCalledWith({
                diary_date: '2025-01-02',
                pads_used: undefined,
                diapers_used: undefined,
            });
        });

        it('throws InternalServerError when update fails', async () => {
            const record = {
                update: jest.fn().mockRejectedValue(new Error('DB error')),
                reload: jest.fn(),
                encrypt_meta: {},
            };

            await expect(service.update(record, { diary_date: '2025-01-02' })).rejects.toThrow(exceptions.InternalServerError);
        });
    });
});
