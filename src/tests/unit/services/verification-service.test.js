import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import VerificationService from '../../../services/verification-service.js';

describe('VerificationService', () => {
    let logger;
    let database;
    let smtp;
    let jwt;
    let file;
    let emailService;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                VerificationCodes: {
                    create: jest.fn(),
                    findOne: jest.fn(),
                    count: jest.fn(),
                },
            },
        };
        smtp = {};
        jwt = {};
        file = {};
        emailService = { sendOtpEmail: jest.fn().mockResolvedValue(undefined) };
        service = new VerificationService({ logger, database, smtp, jwt, file, emailService });
    });

    describe('generateVerificationCode', () => {
        it('returns a 6-digit number', () => {
            const code = service.generateVerificationCode();

            expect(code).toBeGreaterThanOrEqual(100000);
            expect(code).toBeLessThan(1000000);
        });

        it('returns different codes on multiple calls', () => {
            const codes = new Set();
            for (let i = 0; i < 10; i++) {
                codes.add(service.generateVerificationCode());
            }
            // With random generation, we should get some variety
            expect(codes.size).toBeGreaterThan(1);
        });
    });

    describe('sendOtp', () => {
        it('creates verification code and sends email', async () => {
            const email = 'test@example.com';
            const verificationCode = { id: 1, email, code: 123456 };
            database.models.VerificationCodes.create.mockResolvedValue(verificationCode);

            const result = await service.sendOtp(email);

            expect(database.models.VerificationCodes.create).toHaveBeenCalledWith({
                email: email,
                code: expect.any(Number),
            });
            expect(emailService.sendOtpEmail).toHaveBeenCalledWith({
                receiver: { address: email },
                code: expect.any(Number),
            });
            expect(result).toEqual(verificationCode);
        });

        it('includes name in email when provided', async () => {
            const email = 'test@example.com';
            const name = 'John Doe';
            database.models.VerificationCodes.create.mockResolvedValue({ id: 1 });

            await service.sendOtp(email, name);

            expect(emailService.sendOtpEmail).toHaveBeenCalledWith({
                receiver: { name, address: email },
                code: expect.any(Number),
            });
        });

        it('throws InternalServerError when create fails', async () => {
            database.models.VerificationCodes.create.mockRejectedValue(new Error('DB error'));

            await expect(service.sendOtp('test@example.com')).rejects.toThrow(exceptions.InternalServerError);
            expect(logger.error).toHaveBeenCalled();
        });
    });

    describe('verifyOtp', () => {
        it('verifies valid OTP code', async () => {
            const email = 'test@example.com';
            const code = '123456';
            const otpCode = {
                updated_at: new Date(),
                verified_at: null,
                save: jest.fn().mockResolvedValue(undefined),
            };
            database.models.VerificationCodes.findOne.mockResolvedValue(otpCode);

            await service.verifyOtp(email, code);

            expect(otpCode.verified_at).toBeDefined();
            expect(otpCode.save).toHaveBeenCalled();
        });

        it('throws UnprocessableEntity for invalid OTP', async () => {
            database.models.VerificationCodes.findOne.mockResolvedValue(null);

            await expect(service.verifyOtp('test@example.com', '000000')).rejects.toThrow(
                exceptions.UnprocessableEntity
            );
        });

        it('throws UnprocessableEntity for expired OTP', async () => {
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - 1); // 1 day ago
            const otpCode = {
                updated_at: pastDate,
                verified_at: null,
            };
            database.models.VerificationCodes.findOne.mockResolvedValue(otpCode);

            await expect(service.verifyOtp('test@example.com', '123456')).rejects.toThrow(
                exceptions.UnprocessableEntity
            );
        });

        it('throws InternalServerError when findOne fails', async () => {
            database.models.VerificationCodes.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.verifyOtp('test@example.com', '123456')).rejects.toThrow(
                exceptions.InternalServerError
            );
        });

        it('throws InternalServerError when save fails', async () => {
            const otpCode = {
                updated_at: new Date(),
                verified_at: null,
                save: jest.fn().mockRejectedValue(new Error('Save error')),
            };
            database.models.VerificationCodes.findOne.mockResolvedValue(otpCode);

            await expect(service.verifyOtp('test@example.com', '123456')).rejects.toThrow(
                exceptions.InternalServerError
            );
        });
    });

    describe('isOtpExistByEmail', () => {
        it('returns true when OTP exists', async () => {
            database.models.VerificationCodes.count.mockResolvedValue(1);

            const result = await service.isOtpExistByEmail('test@example.com', '123456');

            expect(result).toBe(true);
        });

        it('returns false when OTP does not exist', async () => {
            database.models.VerificationCodes.count.mockResolvedValue(0);

            const result = await service.isOtpExistByEmail('test@example.com', '123456');

            expect(result).toBe(false);
        });

        it('throws InternalServerError on failure', async () => {
            database.models.VerificationCodes.count.mockRejectedValue(new Error('DB error'));

            await expect(service.isOtpExistByEmail('test@example.com', '123456')).rejects.toThrow(
                exceptions.InternalServerError
            );
        });
    });
});
