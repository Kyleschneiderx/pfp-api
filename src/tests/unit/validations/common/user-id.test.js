import { jest } from '@jest/globals';
import userIdValidation from '../../../../middlewares/validations/common/user-id.js';

const runValidation = async (params, userService) => {
    const validation = userIdValidation({ userService });
    const req = { params: { ...params } };
    const result = await validation.run(req);
    return result.errors;
};

describe('userIdValidation', () => {
    it('passes when user exists', async () => {
        const userService = {
            isUserExistByUserId: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation({ user_id: 123 }, userService);
        expect(errors).toHaveLength(0);
        expect(userService.isUserExistByUserId).toHaveBeenCalledWith(123);
    });
    it('rejects when user does not exist', async () => {
        const userService = {
            isUserExistByUserId: jest.fn().mockResolvedValue(false),
        };
        const errors = await runValidation({ user_id: 999 }, userService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('User does not exist.');
    });
    it('rejects when user_id is missing', async () => {
        const userService = { isUserExistByUserId: jest.fn() };
        const errors = await runValidation({}, userService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('sanitizes user_id to number', async () => {
        const userService = {
            isUserExistByUserId: jest.fn().mockResolvedValue(true),
        };
        await runValidation({ user_id: '456' }, userService);
        expect(userService.isUserExistByUserId).toHaveBeenCalledWith(456);
    });
});
