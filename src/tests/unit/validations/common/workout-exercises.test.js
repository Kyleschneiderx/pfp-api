import { jest } from '@jest/globals';
import workoutExercisesValidation from '../../../../middlewares/validations/common/workout-exercises.js';

const runValidation = async (body, exerciseService) => {
    const validations = workoutExercisesValidation({ exerciseService });
    const req = { body };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('workoutExercisesValidation', () => {
    it('passes for valid exercises', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runValidation(
            {
                exercises: [
                    {
                        exercise_id: 1,
                        sets: 3,
                        reps: 10,
                        hold: 5,
                        rest: 30,
                    },
                ],
            },
            exerciseService,
        );
        expect(errors).toHaveLength(0);
    });
    it('rejects when exercise_id does not exist', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(false) };
        const errors = await runValidation(
            {
                exercises: [
                    {
                        exercise_id: 999,
                        sets: 3,
                        reps: 10,
                        hold: 5,
                        rest: 30,
                    },
                ],
            },
            exerciseService,
        );
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when sets is missing', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runValidation(
            {
                exercises: [
                    {
                        exercise_id: 1,
                        reps: 10,
                        hold: 5,
                        rest: 30,
                    },
                ],
            },
            exerciseService,
        );
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when reps is missing', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runValidation(
            {
                exercises: [
                    {
                        exercise_id: 1,
                        sets: 3,
                        hold: 5,
                        rest: 30,
                    },
                ],
            },
            exerciseService,
        );
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when rest is missing', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runValidation(
            {
                exercises: [
                    {
                        exercise_id: 1,
                        sets: 3,
                        reps: 10,
                        hold: 5,
                    },
                ],
            },
            exerciseService,
        );
        expect(errors.length).toBeGreaterThan(0);
    });
});
