import { jest } from '@jest/globals';
import loginValidation from '../../../../middlewares/validations/auth/login.js';
import { USER_ACCOUNT_TYPE_ID } from '../../../../constants/index.js';

const runValidation = async (body, deps) => {
    const validations = loginValidation(deps);
    const req = { body: { ...body } };
    const errors = [];
    for (const v of validations) {
        const result = await v.run(req);
        errors.push(...result.errors);
    }
    return errors;
};

const runValidationWithReq = async (body, deps) => {
    const validations = loginValidation(deps);
    const req = { body: { ...body } };
    const errors = [];
    for (const v of validations) {
        const result = await v.run(req);
        errors.push(...result.errors);
    }
    return { errors, req };
};

describe('loginValidation', () => {
    const userService = {
        getUser: jest.fn(),
    };
    const password = {
        verify: jest.fn(),
    };
    const authService = {
        verifySocialMediaIdToken: jest.fn(),
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('rejects when email and tokens are missing', async () => {
        const errors = await runValidation({}, { userService, password, isAdmin: false, authService });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('rejects when email is invalid', async () => {
        const errors = await runValidation({ email: 'not-an-email' }, { userService, password, isAdmin: false, authService });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('rejects when user not found for email/password', async () => {
        userService.getUser.mockResolvedValue(null);
        const errors = await runValidation({ email: 'user@example.com', password: 'pass' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg === 'Incorrect email or password.')).toBe(true);
        expect(userService.getUser).toHaveBeenCalledWith({
            email: 'user@example.com',
            accountTypeId: USER_ACCOUNT_TYPE_ID,
            include: ['user_profile'],
        });
    });

    it('rejects when password does not match', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'u@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: null,
        });
        password.verify.mockReturnValue(false);
        const errors = await runValidation({ email: 'u@t.com', password: 'wrong' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg === 'Incorrect email or password.')).toBe(true);
    });

    it('rejects when user has google_id and login with email/password', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'u@t.com',
            password: 'hashed',
            google_id: 'g123',
            apple_id: null,
        });
        password.verify.mockReturnValue(true);
        const errors = await runValidation({ email: 'u@t.com', password: 'pass' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg?.includes('Google'))).toBe(true);
    });

    it('passes when email and password match', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'u@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: null,
        });
        password.verify.mockReturnValue(true);
        const errors = await runValidation({ email: 'u@t.com', password: 'pass' }, { userService, password, isAdmin: false, authService });
        expect(errors).toHaveLength(0);
    });

    it('rejects when user has apple_id and login with email/password', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'u@t.com',
            password: 'hashed',
            google_id: null,
            apple_id: 'a123',
        });
        password.verify.mockReturnValue(true);
        const errors = await runValidation({ email: 'u@t.com', password: 'pass' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg?.includes('Apple'))).toBe(true);
    });

    it('rejects when user has no password set', async () => {
        userService.getUser.mockResolvedValue({
            id: 1,
            email: 'u@t.com',
            password: null,
            google_id: null,
            apple_id: null,
        });
        const errors = await runValidation({ email: 'u@t.com', password: 'pass' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg === 'No password set for this account.')).toBe(true);
    });

    it('rejects when google_token is invalid', async () => {
        authService.verifySocialMediaIdToken.mockRejectedValue(new Error('Invalid'));
        const errors = await runValidation({ google_token: 'bad-token' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg === 'Invalid google token.')).toBe(true);
    });

    it('rejects when google_token is valid but account does not exist', async () => {
        authService.verifySocialMediaIdToken.mockResolvedValue({
            firebase: { identities: { 'google.com': ['gid-123'] } },
        });
        userService.getUser.mockResolvedValue(null);
        const errors = await runValidation({ google_token: 'valid-token' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg === 'Account does not exist.')).toBe(true);
        expect(userService.getUser).toHaveBeenCalledWith({
            googleId: 'gid-123',
            accountTypeId: USER_ACCOUNT_TYPE_ID,
            include: ['user_profile'],
        });
    });

    it('passes when google_token is valid and user exists', async () => {
        authService.verifySocialMediaIdToken.mockResolvedValue({
            firebase: { identities: { 'google.com': ['gid-123'] } },
        });
        userService.getUser.mockResolvedValue({ id: 1, email: 'u@t.com' });
        const { errors, req } = await runValidationWithReq({ google_token: 'valid-token' }, { userService, password, isAdmin: false, authService });
        expect(errors).toHaveLength(0);
        expect(req.user).toBeDefined();
    });

    it('rejects when apple_token is invalid', async () => {
        authService.verifySocialMediaIdToken.mockRejectedValue(new Error('Invalid'));
        const errors = await runValidation({ apple_token: 'bad-token' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg === 'Invalid apple token.')).toBe(true);
    });

    it('rejects when apple_token is valid but account does not exist', async () => {
        authService.verifySocialMediaIdToken.mockResolvedValue({
            firebase: { identities: { 'apple.com': ['aid-456'] } },
        });
        userService.getUser.mockResolvedValue(null);
        const errors = await runValidation({ apple_token: 'valid-token' }, { userService, password, isAdmin: false, authService });
        expect(errors.some((e) => e.msg === 'Account does not exist.')).toBe(true);
        expect(userService.getUser).toHaveBeenCalledWith({
            appleId: 'aid-456',
            accountTypeId: USER_ACCOUNT_TYPE_ID,
            include: ['user_profile'],
        });
    });

    it('passes when apple_token is valid and user exists', async () => {
        authService.verifySocialMediaIdToken.mockResolvedValue({
            firebase: { identities: { 'apple.com': ['aid-456'] } },
        });
        userService.getUser.mockResolvedValue({ id: 1, email: 'u@t.com' });
        const { errors, req } = await runValidationWithReq({ apple_token: 'valid-token' }, { userService, password, isAdmin: false, authService });
        expect(errors).toHaveLength(0);
        expect(req.user).toBeDefined();
    });
});
