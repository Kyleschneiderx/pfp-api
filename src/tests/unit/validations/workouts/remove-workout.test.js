import { jest } from '@jest/globals';
import removeWorkoutValidation from '../../../../middlewares/validations/workouts/remove-workout.js';
import { ADMIN_ACCOUNT_TYPE_ID } from '../../../../constants/index.js';

const runValidation = async (params, workoutService, auth = { account_type_id: ADMIN_ACCOUNT_TYPE_ID }) => {
    const validations = removeWorkoutValidation({ workoutService });
    const req = { params: { ...params }, auth };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    const errors = results.flatMap((r) => r.errors);
    return errors;
};

describe('removeWorkoutValidation', () => {
    it('returns an array with one validation', () => {
        const workoutService = { isWorkoutExistById: jest.fn() };
        const validations = removeWorkoutValidation({ workoutService });
        expect(Array.isArray(validations)).toBe(true);
        expect(validations).toHaveLength(1);
    });

    it('passes when workout exists', async () => {
        const workoutService = {
            isWorkoutExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation({ id: 1 }, workoutService);
        expect(errors).toHaveLength(0);
        expect(workoutService.isWorkoutExistById).toHaveBeenCalledWith(1);
    });

    it('rejects when workout does not exist', async () => {
        const workoutService = {
            isWorkoutExistById: jest.fn().mockResolvedValue(false),
        };
        const errors = await runValidation({ id: 999 }, workoutService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Workout does not exist.');
    });

    it('rejects when id is missing', async () => {
        const workoutService = { isWorkoutExistById: jest.fn() };
        const errors = await runValidation({}, workoutService);
        expect(errors.length).toBeGreaterThan(0);
    });
});
