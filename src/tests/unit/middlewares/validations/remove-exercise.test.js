import { jest } from '@jest/globals';
import removeExerciseValidation from '../../../../middlewares/validations/exercises/remove-exercise.js';

describe('removeExerciseValidation', () => {
    let exerciseService;
    let mockReq;

    beforeEach(() => {
        jest.clearAllMocks();
        exerciseService = {
            isExerciseExistById: jest.fn(),
            isExerciseAssociatedWithWorkout: jest.fn(),
            isExerciseAssociatedWithPfPlan: jest.fn(),
        };
        mockReq = {
            params: { id: '1' },
            body: {},
            query: {},
        };
    });

    it('returns an array of validators', () => {
        const validators = removeExerciseValidation({ exerciseService });
        expect(Array.isArray(validators)).toBe(true);
        expect(validators.length).toBeGreaterThan(0);
    });

    it('passes validation when exercise exists and has no associations', async () => {
        exerciseService.isExerciseExistById.mockResolvedValue(true);
        exerciseService.isExerciseAssociatedWithWorkout.mockResolvedValue(false);
        exerciseService.isExerciseAssociatedWithPfPlan.mockResolvedValue(false);

        const validators = removeExerciseValidation({ exerciseService });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(exerciseService.isExerciseExistById).toHaveBeenCalledWith(1);
        expect(exerciseService.isExerciseAssociatedWithWorkout).toHaveBeenCalled();
        expect(exerciseService.isExerciseAssociatedWithPfPlan).toHaveBeenCalled();
    });

    it('fails validation when exercise is associated with workout', async () => {
        exerciseService.isExerciseExistById.mockResolvedValue(true);
        exerciseService.isExerciseAssociatedWithWorkout.mockResolvedValue(true);

        const validators = removeExerciseValidation({ exerciseService });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(exerciseService.isExerciseAssociatedWithWorkout).toHaveBeenCalled();
    });

    it('fails validation when exercise is associated with PF plan', async () => {
        exerciseService.isExerciseExistById.mockResolvedValue(true);
        exerciseService.isExerciseAssociatedWithWorkout.mockResolvedValue(false);
        exerciseService.isExerciseAssociatedWithPfPlan.mockResolvedValue(true);

        const validators = removeExerciseValidation({ exerciseService });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(exerciseService.isExerciseAssociatedWithPfPlan).toHaveBeenCalled();
    });

    it('fails validation when exercise does not exist', async () => {
        exerciseService.isExerciseExistById.mockResolvedValue(false);

        const validators = removeExerciseValidation({ exerciseService });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(exerciseService.isExerciseExistById).toHaveBeenCalledWith(1);
    });
});
