import { jest } from '@jest/globals';
import passwordValidation from '../../../../middlewares/validations/common/password.js';

const runValidation = async (body, options = {}) => {
    const rules = passwordValidation({ ...options });
    const req = { body: { ...body } };
    const results = await Promise.all(rules.map((r) => r.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('passwordValidation', () => {
    it('passes for strong password', async () => {
        const errors = await runValidation({ password: 'StrongP@ss1' });
        expect(errors).toHaveLength(0);
    });
    it('rejects when password is missing', async () => {
        const errors = await runValidation({});
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects weak password without uppercase', async () => {
        const errors = await runValidation({ password: 'weakpass1!' });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects password shorter than 8 characters', async () => {
        const errors = await runValidation({ password: 'Short1!' });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when new password same as old (isReset)', async () => {
        const passwordUtil = { verify: jest.fn().mockReturnValue(true) };
        const rules = passwordValidation({ password: passwordUtil, isReset: true });
        const req = { body: { password: 'NewP@ss123' }, user: { password: 'hashed' } };
        const result = await rules[0].run(req);
        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].msg).toContain('same as old');
    });
    it('passes when new password differs from old (isReset)', async () => {
        const passwordUtil = { verify: jest.fn().mockReturnValue(false) };
        const rules = passwordValidation({ password: passwordUtil, isReset: true });
        const req = { body: { password: 'NewP@ss123' }, user: { password: 'hashed' } };
        const result = await rules[0].run(req);
        expect(result.errors).toHaveLength(0);
    });
    it('validates custom field when field option provided', async () => {
        const errors = await runValidation({ new_password: 'StrongP@ss1' }, { field: 'new_password' });
        expect(errors).toHaveLength(0);
    });
    it('applies isSignup conditional when google_token and apple_token absent', async () => {
        const errors = await runValidation({ password: 'StrongP@ss1' }, { isSignup: true });
        expect(errors).toHaveLength(0);
    });
});
