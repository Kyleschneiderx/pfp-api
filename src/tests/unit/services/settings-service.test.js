import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import SettingsService from '../../../services/settings-service.js';

describe('SettingsService', () => {
    let logger;
    let database;
    let helper;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                AiChatSettings: {
                    findAll: jest.fn(),
                    bulkCreate: jest.fn(),
                },
            },
        };
        helper = {};
        service = new SettingsService({ logger, database, helper });
    });

    describe('getAiCoachSettings', () => {
        it('returns settings as key-value map', async () => {
            const settings = [
                { key: 'model', value: 'gpt-4' },
                { key: 'temperature', value: 0.7 },
            ];
            database.models.AiChatSettings.findAll.mockResolvedValue(settings);

            const result = await service.getAiCoachSettings();

            expect(database.models.AiChatSettings.findAll).toHaveBeenCalledWith({});
            expect(result).toEqual({ model: 'gpt-4', temperature: 0.7 });
        });

        it('returns empty object when no settings', async () => {
            database.models.AiChatSettings.findAll.mockResolvedValue([]);

            const result = await service.getAiCoachSettings();

            expect(result).toEqual({});
        });

        it('throws InternalServerError when findAll throws', async () => {
            database.models.AiChatSettings.findAll.mockRejectedValue(new Error('DB error'));

            await expect(service.getAiCoachSettings()).rejects.toThrow(exceptions.InternalServerError);
            await expect(service.getAiCoachSettings()).rejects.toThrow('Failed to get ai coach settings');
        });
    });

    describe('updateAiCoachSettings', () => {
        it('updates settings and returns bulk create result', async () => {
            const data = { model: 'gpt-4', temperature: 0.8 };
            const existing = [
                { key: 'model', value: 'gpt-3' },
                { key: 'temperature', value: 0.5 },
            ];
            const updated = [
                { key: 'model', value: 'gpt-4' },
                { key: 'temperature', value: 0.8 },
            ];
            database.models.AiChatSettings.findAll.mockResolvedValue(existing);
            database.models.AiChatSettings.bulkCreate.mockResolvedValue(updated);

            const result = await service.updateAiCoachSettings(data);

            expect(database.models.AiChatSettings.findAll).toHaveBeenCalledWith({
                raw: true,
                where: { key: ['model', 'temperature'] },
            });
            expect(database.models.AiChatSettings.bulkCreate).toHaveBeenCalledWith(
                [
                    { key: 'model', value: 'gpt-4' },
                    { key: 'temperature', value: 0.8 },
                ],
                { updateOnDuplicate: ['value'] },
            );
            expect(result).toEqual(updated);
        });

        it('preserves existing value when key not in data', async () => {
            const data = { model: 'gpt-4' };
            const existing = [
                { key: 'model', value: 'gpt-3' },
                { key: 'temperature', value: 0.5 },
            ];
            database.models.AiChatSettings.findAll.mockResolvedValue(existing);
            database.models.AiChatSettings.bulkCreate.mockResolvedValue([]);

            await service.updateAiCoachSettings(data);

            expect(database.models.AiChatSettings.bulkCreate).toHaveBeenCalledWith(
                [
                    { key: 'model', value: 'gpt-4' },
                    { key: 'temperature', value: 0.5 },
                ],
                { updateOnDuplicate: ['value'] },
            );
        });

        it('throws InternalServerError when findAll throws', async () => {
            database.models.AiChatSettings.findAll.mockRejectedValue(new Error('DB error'));

            await expect(service.updateAiCoachSettings({ key: 'val' })).rejects.toThrow(exceptions.InternalServerError);
        });

        it('throws InternalServerError when bulkCreate throws synchronously', async () => {
            database.models.AiChatSettings.findAll.mockResolvedValue([{ key: 'k', value: 'v' }]);
            database.models.AiChatSettings.bulkCreate.mockImplementation(() => {
                throw new Error('DB error');
            });

            await expect(service.updateAiCoachSettings({ k: 'v' })).rejects.toThrow(exceptions.InternalServerError);
        });
    });
});
