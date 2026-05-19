import { jest } from '@jest/globals';
import { Op } from 'sequelize';
import ExerciseService from '../../../services/exercise-service.js';

describe('ExerciseService', () => {
    let logger;
    let database;
    let queryBuilder;
    let customFilter;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                Exercises: {
                    findAndCountAll: jest.fn(),
                },
            },
        };
        queryBuilder = {
            init: jest.fn().mockReturnThis(),
            allowedFilter: () => ({}),
            allowedSearch: () => ({}),
            allowedPaginate: () => ({}),
            allowedInclude: () => ({}),
            paginateResult: jest.fn((result) => ({ data: result.rows })),
        };
        customFilter = {
            providerScope: jest.fn().mockReturnValue({}),
        };
        service = new ExerciseService({
            logger,
            database,
            storage: {},
            helper: {},
            file: {},
            queryBuilder,
            customFilter,
        });
    });

    describe('getExercises', () => {
        it('filters provider-owned content when is_own is true', async () => {
            database.models.Exercises.findAndCountAll.mockResolvedValue({ count: 1, rows: [{ id: 1 }] });

            await service.getExercises({ is_own: true });

            expect(database.models.Exercises.findAndCountAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        provider_id: { [Op.ne]: null },
                    }),
                }),
            );
        });

        it('filters public content when is_own is false', async () => {
            database.models.Exercises.findAndCountAll.mockResolvedValue({ count: 1, rows: [{ id: 1 }] });

            await service.getExercises({ is_own: false });

            expect(database.models.Exercises.findAndCountAll).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        provider_id: null,
                    }),
                }),
            );
        });

        it('does not apply is_own filter when undefined', async () => {
            database.models.Exercises.findAndCountAll.mockResolvedValue({ count: 1, rows: [{ id: 1 }] });

            await service.getExercises({});

            const { where } = database.models.Exercises.findAndCountAll.mock.calls[0][0];
            expect(where.provider_id).toBeUndefined();
        });
    });
});
