import { jest } from '@jest/globals';
import removeUserValidation from '../../../../middlewares/validations/users/remove-user.js';

const runValidation = async (params, userService) => {
    const validations = removeUserValidation({ userService });
    const req = { params: { ...params } };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    const errors = results.flatMap((r) => r.errors);
    return errors;
};

describe('removeUserValidation', () => {
    it('returns an array with one validation', () => {
        const userService = { isUserExistByUserId: jest.fn() };
        const validations = removeUserValidation({ userService });
        expect(Array.isArray(validations)).toBe(true);
        expect(validations).toHaveLength(1);
    });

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
});
