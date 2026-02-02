import { jest } from '@jest/globals';
import sendInviteValidation from '../../../../middlewares/validations/users/send-invite.js';

const runValidation = async (params, userService) => {
    const chain = sendInviteValidation({ userService });
    const req = { params: { ...params } };
    const result = await chain.run(req);
    return { errors: result.errors, req };
};

describe('sendInviteValidation', () => {
    it('rejects when user does not exist', async () => {
        const userService = {
            isUserExistByUserId: jest.fn().mockResolvedValue(true),
            getUser: jest.fn().mockResolvedValue(null),
        };
        const { errors } = await runValidation({ user_id: 123 }, userService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Invalid user')).toBe(true);
        expect(userService.getUser).toHaveBeenCalledWith({
            userId: 123,
            accountTypeId: 2,
            include: ['user_profile'],
        });
    });

    it('rejects when user already set up their account', async () => {
        const userService = {
            isUserExistByUserId: jest.fn().mockResolvedValue(true),
            getUser: jest.fn().mockResolvedValue({
                id: 1,
                email: 'a@b.com',
                password: 'hashed',
            }),
        };
        const { errors } = await runValidation({ user_id: 1 }, userService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'User already set up their account')).toBe(true);
    });

    it('passes when user exists and has no password', async () => {
        const user = { id: 1, email: 'invite@b.com', password: null };
        const userService = {
            isUserExistByUserId: jest.fn().mockResolvedValue(true),
            getUser: jest.fn().mockResolvedValue(user),
        };
        const { errors, req } = await runValidation({ user_id: 1 }, userService);
        expect(errors).toHaveLength(0);
        expect(userService.getUser).toHaveBeenCalledWith({
            userId: 1,
            accountTypeId: 2,
            include: ['user_profile'],
        });
        expect(req.user).toBeUndefined();
    });

    it('rejects when user_id is missing', async () => {
        const userService = { getUser: jest.fn() };
        const { errors } = await runValidation({}, userService);
        expect(errors.length).toBeGreaterThan(0);
    });
});
