import { jest } from '@jest/globals';
import tokenValidation from '../../../../middlewares/validations/common/token.js';

const runValidation = async (body, authService) => {
    const validation = tokenValidation({ authService });
    const req = { body: { ...body } };
    const result = await validation.run(req);
    return result.errors;
};

describe('tokenValidation', () => {
    it('passes when token is valid', async () => {
        const authService = {
            verifyResetPasswordRequestReference: jest.fn().mockResolvedValue(undefined),
        };
        const errors = await runValidation({ token: 'valid-token-123' }, authService);
        expect(errors).toHaveLength(0);
        expect(authService.verifyResetPasswordRequestReference).toHaveBeenCalledWith('valid-token-123');
    });
    it('rejects when token is missing', async () => {
        const authService = { verifyResetPasswordRequestReference: jest.fn() };
        const errors = await runValidation({}, authService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when token is not a string', async () => {
        const authService = {
            verifyResetPasswordRequestReference: jest.fn().mockRejectedValue(new Error()),
        };
        const errors = await runValidation({ token: 12345 }, authService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when verification fails', async () => {
        const authService = {
            verifyResetPasswordRequestReference: jest
                .fn()
                .mockRejectedValue(new Error('{"message":"Invalid token"}')),
        };
        const errors = await runValidation({ token: 'invalid-token' }, authService);
        expect(errors.length).toBeGreaterThan(0);
    });
});
