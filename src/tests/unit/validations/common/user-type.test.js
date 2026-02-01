import { jest } from '@jest/globals';
import userTypeValidation from '../../../../middlewares/validations/common/user-type.js';

const runValidation = async (body, selectionService, options = {}) => {
    const validation = userTypeValidation({ selectionService, ...options });
    const req = { body: { ...body } };
    const result = await validation.run(req);
    return result.errors;
};

describe('userTypeValidation', () => {
    it('passes when type_id exists and is valid', async () => {
        const selectionService = { isUserTypeExist: jest.fn().mockResolvedValue(true) };
        const errors = await runValidation({ type_id: 1 }, selectionService);
        expect(errors).toHaveLength(0);
        expect(selectionService.isUserTypeExist).toHaveBeenCalledWith(1);
    });
    it('rejects when type_id is missing and not optional', async () => {
        const selectionService = { isUserTypeExist: jest.fn() };
        const errors = await runValidation({}, selectionService, { isOptional: false });
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('User type is required.');
    });
    it('rejects when type does not exist', async () => {
        const selectionService = { isUserTypeExist: jest.fn().mockResolvedValue(false) };
        const errors = await runValidation({ type_id: 999 }, selectionService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('User type does not exist.');
    });
    it('passes when optional and type_id is absent', async () => {
        const selectionService = { isUserTypeExist: jest.fn() };
        const errors = await runValidation({}, selectionService, { isOptional: true });
        expect(errors).toHaveLength(0);
        expect(selectionService.isUserTypeExist).not.toHaveBeenCalled();
    });
    it('sanitizes type_id to number', async () => {
        const selectionService = { isUserTypeExist: jest.fn().mockResolvedValue(true) };
        await runValidation({ type_id: '2' }, selectionService);
        expect(selectionService.isUserTypeExist).toHaveBeenCalledWith(2);
    });
});
