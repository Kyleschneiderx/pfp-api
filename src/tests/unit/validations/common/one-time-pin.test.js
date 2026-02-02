import { jest } from '@jest/globals';
import oneTimePinValidation from '../../../../middlewares/validations/common/one-time-pin.js';

const runValidation = async (body, verificationService, options = {}) => {
    const validation = oneTimePinValidation({ verificationService, ...options });
    const req = { body: { ...body }, params: {} };
    const result = await validation.run(req);
    return result.errors;
};

describe('oneTimePinValidation', () => {
    it('passes when OTP is valid', async () => {
        const verificationService = { verifyOtp: jest.fn().mockResolvedValue(undefined) };
        const errors = await runValidation({ email: 'user@test.com', otp: '123456' }, verificationService);
        expect(errors).toHaveLength(0);
        expect(verificationService.verifyOtp).toHaveBeenCalledWith('user@test.com', '123456');
    });
    it('rejects when OTP is missing', async () => {
        const verificationService = { verifyOtp: jest.fn() };
        const errors = await runValidation({ email: 'user@test.com' }, verificationService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when OTP is not 6 characters', async () => {
        const verificationService = { verifyOtp: jest.fn() };
        const errors = await runValidation({ email: 'user@test.com', otp: '12345' }, verificationService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('OTP should be 6 characters long.');
    });
    it('uses user email from userService when params.user present', async () => {
        const verificationService = { verifyOtp: jest.fn().mockResolvedValue(undefined) };
        const userService = { getUser: jest.fn().mockResolvedValue({ email: 'other@test.com' }) };
        const validation = oneTimePinValidation({ verificationService, userService });
        const req = { body: { otp: '123456' }, params: { user: 1 } };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
        expect(userService.getUser).toHaveBeenCalledWith({ userId: 1 });
        expect(verificationService.verifyOtp).toHaveBeenCalledWith('other@test.com', '123456');
    });
    it('rejects when verification fails', async () => {
        const verificationService = {
            verifyOtp: jest.fn().mockRejectedValue(new Error('{"message":"Invalid OTP"}')),
        };
        const errors = await runValidation({ email: 'user@test.com', otp: '000000' }, verificationService);
        expect(errors.length).toBeGreaterThan(0);
    });
});
