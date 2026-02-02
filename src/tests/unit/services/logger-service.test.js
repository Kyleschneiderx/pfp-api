import { jest } from '@jest/globals';
import LoggerService from '../../../services/logger-service.js';

describe('LoggerService', () => {
    let logger;
    let database;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                ApiLogs: { create: jest.fn(), destroy: jest.fn() },
                SystemAudits: { create: jest.fn() },
            },
        };
        service = new LoggerService({ logger, database });
    });

    describe('logApiRequest', () => {
        it('creates and returns api log when create succeeds', async () => {
            const log = { endpoint: '/api/test', method: 'GET' };
            const created = { id: 1, ...log };
            database.models.ApiLogs.create.mockResolvedValue(created);

            const result = await service.logApiRequest(log);

            expect(database.models.ApiLogs.create).toHaveBeenCalledWith(log);
            expect(result).toEqual(created);
        });

        it('logs error when create throws synchronously', async () => {
            const log = { endpoint: '/api/test' };
            const error = new Error('DB error');
            database.models.ApiLogs.create.mockImplementation(() => {
                throw error;
            });

            const result = await service.logApiRequest(log);

            expect(logger.error).toHaveBeenCalledWith('Failed to log api request.', error);
            expect(result).toBeUndefined();
        });
    });

    describe('logSystemAudit', () => {
        it('creates and returns audit when create succeeds', async () => {
            const created = { id: 1, user_id: 5, description_id: 2 };
            database.models.SystemAudits.create.mockResolvedValue(created);

            const result = await service.logSystemAudit(5, 2, { action: 'login' });

            expect(database.models.SystemAudits.create).toHaveBeenCalledWith({
                user_id: 5,
                description_id: 2,
                metadata: { action: 'login' },
            });
            expect(result).toEqual(created);
        });

        it('uses empty metadata when not provided', async () => {
            database.models.SystemAudits.create.mockResolvedValue({});

            await service.logSystemAudit(1, 1);

            expect(database.models.SystemAudits.create).toHaveBeenCalledWith({
                user_id: 1,
                description_id: 1,
                metadata: {},
            });
        });

        it('logs error when create throws synchronously', async () => {
            const error = new Error('DB error');
            database.models.SystemAudits.create.mockImplementation(() => {
                throw error;
            });

            const result = await service.logSystemAudit(1, 1);

            expect(logger.error).toHaveBeenCalledWith('Failed to log system aud.', error);
            expect(result).toBeUndefined();
        });
    });

    describe('removeApiLogs', () => {
        it('destroys logs older than 30 days', async () => {
            database.models.ApiLogs.destroy.mockResolvedValue(10);

            await service.removeApiLogs();

            const destroyCall = database.models.ApiLogs.destroy.mock.calls[0][0];
            expect(destroyCall.force).toBe(true);
            expect(destroyCall.paranoid).toBe(false);
            expect(destroyCall.where.created_at).toBeDefined();
        });

        it('logs error when destroy throws', async () => {
            const error = new Error('DB error');
            database.models.ApiLogs.destroy.mockRejectedValue(error);

            await service.removeApiLogs();

            expect(logger.error).toHaveBeenCalledWith('Failed to remove old logs.', error);
        });
    });
});
