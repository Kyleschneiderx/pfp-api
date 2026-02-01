import { jest } from '@jest/globals';
import adminLoginValidation from '../../../../middlewares/validations/auth/admin-login.js';
import { ADMIN_ACCOUNT_TYPE_ID } from '../../../../constants/index.js';

const runValidation = async (body, deps) => {
    const validations = adminLoginValidation(deps);
    const req = { body: { ...body } };
    const errors = [];
    for (const v of validations) {
        const result = await v.run(req);
        errors.push(...result.errors);
    }
    return errors;
};

describe('adminLoginValidation', () => {
    const userService = {
        getUser: jest.fn(),
    };
    const password = {
        verify: jest.fn(),
    };
    const authService = {
        verifyTwoFactorAuthentication: jest.fn(),
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('rejects when email is missing', async () => {
        const errors = await runValidation({ password: 'pass' }, { userService, password, authService });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('rejects when user not found', async () => {
        userService.getUser.mockResolvedValue(null);
        const errors = await runValidation({ email: 'admin@example.com', password: 'pass' }, { userService, password, authService });
        expect(errors.some((e) => e.msg === 'Incorrect email or password.')).toBe(true);
        expect(userService.getUser).toHaveBeenCalledWith({
            email: 'admin@example.com',
            accountTypeId: ADMIN_ACCOUNT_TYPE_ID,
            include: ['user_profile'],
        });
    });

    it('rejects when password does not match', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'admin@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: null,
        });
        password.verify.mockReturnValue(false);
        const errors = await runValidation({ email: 'admin@t.com', password: 'wrong' }, { userService, password, authService });
        expect(errors.some((e) => e.msg === 'Incorrect email or password.')).toBe(true);
    });

    it('passes when email and password match', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'admin@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: null,
        });
        password.verify.mockReturnValue(true);
        const errors = await runValidation({ email: 'admin@t.com', password: 'pass' }, { userService, password, authService });
        expect(errors).toHaveLength(0);
    });

    it('rejects when user has google_id and login with email/password', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'admin@t.com',
            password: 'hashed',
            google_id: 'g123',
            apple_id: null,
        });
        password.verify.mockReturnValue(true);
        const errors = await runValidation({ email: 'admin@t.com', password: 'pass' }, { userService, password, authService });
        expect(errors.some((e) => e.msg?.includes('Google'))).toBe(true);
    });

    it('rejects when user has apple_id and login with email/password', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'admin@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: 'a123',
        });
        password.verify.mockReturnValue(true);
        const errors = await runValidation({ email: 'admin@t.com', password: 'pass' }, { userService, password, authService });
        expect(errors.some((e) => e.msg?.includes('Apple'))).toBe(true);
    });

    it('rejects when user has no password set', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'admin@t.com',
            password: null,
            google_id: null,
            apple_id: null,
        });
        const errors = await runValidation({ email: 'admin@t.com', password: 'pass' }, { userService, password, authService });
        expect(errors.some((e) => e.msg === 'No password set for this account.')).toBe(true);
    });

    it('rejects when twofa_code is required but invalid', async () => {
        const originalEnv = process.env.APP_ENV;
        process.env.APP_ENV = 'testing';
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'admin@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: null,
            twofa_secret: 'secret',
        });
        password.verify.mockReturnValue(true);
        authService.verifyTwoFactorAuthentication.mockResolvedValue(false);
        const errors = await runValidation({ email: 'admin@t.com', password: 'pass', twofa_code: '123456' }, { userService, password, authService });
        process.env.APP_ENV = originalEnv;
        expect(errors.some((e) => e.msg === 'Invalid two-factor authentication code.')).toBe(true);
    });

    it('passes when twofa_code is valid', async () => {
        const originalEnv = process.env.APP_ENV;
        process.env.APP_ENV = 'testing';
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'admin@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: null,
            twofa_secret: 'secret',
        });
        password.verify.mockReturnValue(true);
        authService.verifyTwoFactorAuthentication.mockResolvedValue(true);
        const errors = await runValidation({ email: 'admin@t.com', password: 'pass', twofa_code: '123456' }, { userService, password, authService });
        process.env.APP_ENV = originalEnv;
        expect(errors).toHaveLength(0);
    });
});
