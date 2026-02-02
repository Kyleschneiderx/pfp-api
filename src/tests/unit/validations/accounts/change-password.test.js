import { jest } from '@jest/globals';
import changePasswordValidation from '../../../../middlewares/validations/accounts/change-password.js';

const runValidation = async (req, { accountService, password } = {}) => {
    const container = {
        accountService: accountService || { get: jest.fn().mockResolvedValue(null) },
        password: password || { verify: jest.fn().mockReturnValue(true) },
    };
    const validations = changePasswordValidation(container);
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('changePasswordValidation (accounts)', () => {
    it('returns validation rules array', () => {
        const validations = changePasswordValidation({
            accountService: { get: jest.fn() },
            password: { verify: jest.fn() },
        });
        expect(Array.isArray(validations)).toBe(true);
        expect(validations.length).toBeGreaterThan(0);
    });

    it('calls accountService.get with user id from params', async () => {
        const accountService = {
            get: jest.fn().mockResolvedValue({ id: 5, password: 'hashed' }),
        };
        const req = {
            params: { user: '5' },
            body: { password: 'NewP@ss123' },
            auth: { user_id: 99 },
        };
        await runValidation(req, { accountService });
        expect(accountService.get).toHaveBeenCalledWith({ id: '5' });
    });

    it('passes when admin changes another user password (no old_password required)', async () => {
        const accountService = {
            get: jest.fn().mockResolvedValue({ id: 10, password: 'hashed' }),
        };
        const req = {
            params: { user: '10' },
            body: { password: 'NewP@ss123' },
            auth: { user_id: 1 },
        };
        const errors = await runValidation(req, { accountService });
        expect(errors).toHaveLength(0);
    });

    it('passes when user changes own password with correct old password', async () => {
        const accountService = {
            get: jest.fn().mockResolvedValue({ id: 7, password: 'hashed' }),
        };
        const password = { verify: jest.fn().mockReturnValue(true) };
        const req = {
            params: { user: '7' },
            body: {
                old_password: 'OldP@ss123',
                password: 'NewP@ss123',
            },
            auth: { user_id: 7 },
        };
        const errors = await runValidation(req, { accountService, password });
        expect(errors).toHaveLength(0);
        expect(password.verify).toHaveBeenCalledWith('OldP@ss123', 'hashed');
    });

    it('rejects when user changes own password but old password is incorrect', async () => {
        const accountService = {
            get: jest.fn().mockResolvedValue({ id: 7, password: 'hashed' }),
        };
        const password = { verify: jest.fn().mockReturnValue(false) };
        const req = {
            params: { user: '7' },
            body: {
                old_password: 'WrongOld',
                password: 'NewP@ss123',
            },
            auth: { user_id: 7 },
        };
        const errors = await runValidation(req, { accountService, password });
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Incorrect old password.')).toBe(true);
    });

    it('rejects when new password is weak', async () => {
        const accountService = {
            get: jest.fn().mockResolvedValue({ id: 7, password: 'hashed' }),
        };
        const password = { verify: jest.fn().mockReturnValue(true) };
        const req = {
            params: { user: '7' },
            body: {
                old_password: 'OldP@ss123',
                password: 'weak',
            },
            auth: { user_id: 7 },
        };
        const errors = await runValidation(req, { accountService, password });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('rejects when new password is missing', async () => {
        const accountService = {
            get: jest.fn().mockResolvedValue({ id: 7, password: 'hashed' }),
        };
        const password = { verify: jest.fn().mockReturnValue(true) };
        const req = {
            params: { user: '7' },
            body: {
                old_password: 'OldP@ss123',
            },
            auth: { user_id: 7 },
        };
        const errors = await runValidation(req, { accountService, password });
        expect(errors.length).toBeGreaterThan(0);
    });
});
