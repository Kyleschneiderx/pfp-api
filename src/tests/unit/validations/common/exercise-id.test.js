import { jest } from '@jest/globals';
import exerciseIdValidation from '../../../../middlewares/validations/common/exercise-id.js';

const runParamValidation = async (params, exerciseService, options = {}) => {
    const validation = exerciseIdValidation({ exerciseService, ...options });
    const req = { params: { ...params } };
    const result = await validation.run(req);
    return result.errors;
};

describe('exerciseIdValidation', () => {
    it('passes when exercise exists', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runParamValidation({ id: 1 }, exerciseService);
        expect(errors).toHaveLength(0);
        expect(exerciseService.isExerciseExistById).toHaveBeenCalledWith(1);
    });
    it('rejects when exercise does not exist', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(false) };
        const errors = await runParamValidation({ id: 999 }, exerciseService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Exercise does not exist.');
    });
    it('rejects when id is missing', async () => {
        const exerciseService = { isExerciseExistById: jest.fn() };
        const errors = await runParamValidation({}, exerciseService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes when optional and id is absent', async () => {
        const exerciseService = { isExerciseExistById: jest.fn() };
        const validation = exerciseIdValidation({ exerciseService, isRequired: false });
        const req = { params: {} };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
    });
    it('validates body when isBody true', async () => {
        const exerciseService = { isExerciseExistById: jest.fn().mockResolvedValue(true) };
        const validation = exerciseIdValidation({ exerciseService, isBody: true });
        const req = { body: { id: 5 } };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
    });
});
