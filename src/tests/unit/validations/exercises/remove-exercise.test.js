import { jest } from '@jest/globals';
import removeExerciseValidation from '../../../../middlewares/validations/exercises/remove-exercise.js';

const runValidation = async (params, exerciseService) => {
    const validations = removeExerciseValidation({ exerciseService });
    const req = { params: { ...params } };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    const errors = results.flatMap((r) => r.errors);
    return errors;
};

describe('removeExerciseValidation', () => {
    it('passes when exercise exists and is not associated with workout or PF plan', async () => {
        const exerciseService = {
            isExerciseExistById: jest.fn().mockResolvedValue(true),
            isExerciseAssociatedWithWorkout: jest.fn().mockResolvedValue(false),
            isExerciseAssociatedWithPfPlan: jest.fn().mockResolvedValue(false),
        };
        const errors = await runValidation({ id: 1 }, exerciseService);
        expect(errors).toHaveLength(0);
        expect(exerciseService.isExerciseExistById).toHaveBeenCalledWith(1);
        expect(exerciseService.isExerciseAssociatedWithWorkout).toHaveBeenCalledWith(1);
        expect(exerciseService.isExerciseAssociatedWithPfPlan).toHaveBeenCalledWith(1);
    });

    it('rejects when exercise is associated with workout', async () => {
        const exerciseService = {
            isExerciseExistById: jest.fn().mockResolvedValue(true),
            isExerciseAssociatedWithWorkout: jest.fn().mockResolvedValue(true),
            isExerciseAssociatedWithPfPlan: jest.fn(),
        };
        const errors = await runValidation({ id: 5 }, exerciseService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Exercise is associated with workout')).toBe(true);
        expect(exerciseService.isExerciseAssociatedWithPfPlan).not.toHaveBeenCalled();
    });

    it('rejects when exercise is associated with PF plan', async () => {
        const exerciseService = {
            isExerciseExistById: jest.fn().mockResolvedValue(true),
            isExerciseAssociatedWithWorkout: jest.fn().mockResolvedValue(false),
            isExerciseAssociatedWithPfPlan: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation({ id: 5 }, exerciseService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Exercise is associated with PF plan')).toBe(true);
    });

    it('rejects when exercise does not exist', async () => {
        const exerciseService = {
            isExerciseExistById: jest.fn().mockResolvedValue(false),
            isExerciseAssociatedWithWorkout: jest.fn().mockResolvedValue(false),
            isExerciseAssociatedWithPfPlan: jest.fn().mockResolvedValue(false),
        };
        const errors = await runValidation({ id: 999 }, exerciseService);
        expect(errors.length).toBeGreaterThan(0);
    });

    it('rejects when id is missing', async () => {
        const exerciseService = {
            isExerciseExistById: jest.fn(),
            isExerciseAssociatedWithWorkout: jest.fn(),
            isExerciseAssociatedWithPfPlan: jest.fn(),
        };
        const errors = await runValidation({}, exerciseService);
        expect(errors.length).toBeGreaterThan(0);
    });
});
