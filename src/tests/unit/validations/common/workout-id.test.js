import { jest } from '@jest/globals';
import workoutIdValidation from '../../../../middlewares/validations/common/workout-id.js';
import { ADMIN_ACCOUNT_TYPE_ID } from '../../../../constants/index.js';

const runParamValidation = async (params, workoutService, options = {}) => {
    const validation = workoutIdValidation({
        workoutService,
        ...options,
    });
    const req = { params: { ...params }, auth: { account_type_id: ADMIN_ACCOUNT_TYPE_ID } };
    const result = await validation.run(req);
    return result.errors;
};

describe('workoutIdValidation', () => {
    it('passes when admin and workout exists', async () => {
        const workoutService = { isWorkoutExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runParamValidation({ id: 1 }, workoutService);
        expect(errors).toHaveLength(0);
        expect(workoutService.isWorkoutExistById).toHaveBeenCalledWith(1);
    });
    it('rejects when workout does not exist', async () => {
        const workoutService = { isWorkoutExistById: jest.fn().mockResolvedValue(false) };
        const errors = await runParamValidation({ id: 999 }, workoutService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Workout does not exist.');
    });
    it('checks published workout when non-admin', async () => {
        const workoutService = {
            isPublishedWorkoutExistById: jest.fn().mockResolvedValue(true),
        };
        const validation = workoutIdValidation({ workoutService });
        const req = {
            params: { id: 1 },
            auth: { account_type_id: 2 },
        };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
        expect(workoutService.isPublishedWorkoutExistById).toHaveBeenCalledWith(1);
    });
    it('checks published when isPublishedOnly true for admin', async () => {
        const workoutService = {
            isPublishedWorkoutExistById: jest.fn().mockResolvedValue(true),
        };
        const validation = workoutIdValidation({
            workoutService,
            isPublishedOnly: true,
        });
        const req = {
            params: { id: 1 },
            auth: { account_type_id: ADMIN_ACCOUNT_TYPE_ID },
        };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
        expect(workoutService.isPublishedWorkoutExistById).toHaveBeenCalledWith(1);
    });
});
