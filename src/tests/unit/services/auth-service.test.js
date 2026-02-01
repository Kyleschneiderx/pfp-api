import { jest } from '@jest/globals';
import * as exceptions from '../../../exceptions/index.js';
import {
    AUTH_TOKEN_EXPIRATION_IN_MINUTES,
    DEFAULT_RESET_PASSWORD_REQUEST_STATUS_ID,
    RESET_PASSWORD_EXPIRATION_IN_SECONDS,
    USER_ACCOUNT_TYPE_ID,
} from '../../../constants/index.js';
import AuthService from '../../../services/auth-service.js';

describe('AuthService', () => {
    let logger;
    let database;
    let jwt;
    let ssoAuthentication;
    let twoFA;
    let keyManager;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        database = {
            models: {
                ResetPasswordRequests: {
                    findOne: jest.fn(),
                    create: jest.fn(),
                    update: jest.fn(),
                },
            },
        };
        jwt = { generate: jest.fn() };
        ssoAuthentication = { verifyIdToken: jest.fn(), createCustomToken: jest.fn() };
        twoFA = { generateSecret: jest.fn(), generateQRCodeUri: jest.fn(), generateQRCodeImage: jest.fn(), verifyCode: jest.fn() };
        keyManager = { getActiveKey: jest.fn(), getKeyById: jest.fn(), encrypt: jest.fn(), decrypt: jest.fn() };
        service = new AuthService({
            logger,
            database,
            jwt,
            ssoAuthentication,
            twoFA,
            keyManager,
        });
    });

    describe('generateSession', () => {
        it('returns access and expires when jwt.generate succeeds', () => {
            const user = { id: 1, account_type_id: 1 };
            jwt.generate.mockReturnValue({ token: 'jwt-token', expires: 12345 });
            const result = service.generateSession(user);
            expect(jwt.generate).toHaveBeenCalledWith(
                process.env.JWT_SECRET,
                { user: { user_id: 1, account_type_id: 1 } },
                expect.objectContaining({
                    algorithm: process.env.JWT_ALGORITHM,
                    expiration: AUTH_TOKEN_EXPIRATION_IN_MINUTES,
                }),
            );
            expect(result).toEqual({ access: 'jwt-token', expires: 12345 });
        });

        it('uses expiration 0 when user is USER_ACCOUNT_TYPE_ID', () => {
            const user = { id: 1, account_type_id: USER_ACCOUNT_TYPE_ID };
            jwt.generate.mockReturnValue({ token: 't', expires: 0 });
            service.generateSession(user);
            expect(jwt.generate).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ expiration: 0 }));
        });

        it('throws InternalServerError when jwt.generate throws', () => {
            const user = { id: 1, account_type_id: 2 };
            jwt.generate.mockImplementation(() => {
                throw new Error('jwt error');
            });
            expect(() => service.generateSession(user)).toThrow(exceptions.InternalServerError);
            expect(() => service.generateSession(user)).toThrow('Failed to generate JWT token.');
        });
    });

    describe('generateResetPasswordToken', () => {
        it('returns token and creates reset password request', async () => {
            jwt.generate.mockReturnValue({ token: 'reset-token', expires: 100 });
            database.models.ResetPasswordRequests.create.mockResolvedValue({ id: 1 });
            const user = { id: 5 };
            const result = await service.generateResetPasswordToken(user);
            expect(result).toBe('reset-token');
            expect(jwt.generate).toHaveBeenCalled();
            expect(database.models.ResetPasswordRequests.create).toHaveBeenCalledWith({
                user_id: 5,
                reference: 'reset-token',
                status_id: DEFAULT_RESET_PASSWORD_REQUEST_STATUS_ID,
            });
        });

        it('throws InternalServerError when jwt.generate throws', async () => {
            jwt.generate.mockImplementation(() => {
                throw new Error('jwt error');
            });
            await expect(service.generateResetPasswordToken({ id: 1 })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getResetPasswordByToken', () => {
        it('returns reset request when found', async () => {
            const request = { id: 1, reference: 'ref' };
            database.models.ResetPasswordRequests.findOne.mockResolvedValue(request);
            const result = await service.getResetPasswordByToken('ref');
            expect(result).toBe(request);
            expect(database.models.ResetPasswordRequests.findOne).toHaveBeenCalledWith({
                where: { reference: 'ref', status_id: DEFAULT_RESET_PASSWORD_REQUEST_STATUS_ID },
            });
        });

        it('rejects when findOne throws', async () => {
            database.models.ResetPasswordRequests.findOne.mockRejectedValue(new Error('db error'));
            await expect(service.getResetPasswordByToken('ref')).rejects.toThrow('db error');
        });
    });

    describe('createResetPasswordRequest', () => {
        it('creates and returns request', async () => {
            const created = { id: 1, user_id: 1, reference: 'r', status_id: 1 };
            database.models.ResetPasswordRequests.create.mockResolvedValue(created);
            const result = await service.createResetPasswordRequest({
                userId: 1,
                reference: 'r',
                statusId: 1,
            });
            expect(result).toBe(created);
            expect(database.models.ResetPasswordRequests.create).toHaveBeenCalledWith({
                user_id: 1,
                reference: 'r',
                status_id: 1,
            });
        });

        it('throws InternalServerError when create throws', async () => {
            database.models.ResetPasswordRequests.create.mockRejectedValue(new Error('db error'));
            await expect(service.createResetPasswordRequest({ userId: 1, reference: 'r', statusId: 1 })).rejects.toThrow(
                exceptions.InternalServerError,
            );
        });
    });

    describe('updateResetPasswordRequestStatus', () => {
        it('updates and returns', async () => {
            database.models.ResetPasswordRequests.update.mockResolvedValue([1]);
            await service.updateResetPasswordRequestStatus(10, 2);
            expect(database.models.ResetPasswordRequests.update).toHaveBeenCalledWith({ status_id: 2 }, { where: { id: 10 } });
        });

        it('rejects when update throws', async () => {
            database.models.ResetPasswordRequests.update.mockRejectedValue(new Error('db error'));
            await expect(service.updateResetPasswordRequestStatus(1, 2)).rejects.toThrow('db error');
        });
    });

    describe('verifyResetPasswordRequestReference', () => {
        it('throws UnprocessableEntity when request not found', async () => {
            database.models.ResetPasswordRequests.findOne.mockResolvedValue(null);
            await expect(service.verifyResetPasswordRequestReference('bad')).rejects.toThrow(exceptions.UnprocessableEntity);
            await expect(service.verifyResetPasswordRequestReference('bad')).rejects.toThrow('Invalid token.');
        });

        it('throws UnprocessableEntity when code is expired', async () => {
            const created = new Date(Date.now() - (RESET_PASSWORD_EXPIRATION_IN_SECONDS + 1) * 1000);
            database.models.ResetPasswordRequests.findOne.mockResolvedValue({
                id: 1,
                reference: 'ref',
                created_at: created,
            });
            await expect(service.verifyResetPasswordRequestReference('ref')).rejects.toThrow(exceptions.UnprocessableEntity);
            await expect(service.verifyResetPasswordRequestReference('ref')).rejects.toThrow('Expired token.');
        });

        it('returns request when valid and not expired', async () => {
            const created = new Date();
            const request = { id: 1, reference: 'ref', created_at: created };
            database.models.ResetPasswordRequests.findOne.mockResolvedValue(request);
            const result = await service.verifyResetPasswordRequestReference('ref');
            expect(result).toBe(request);
        });

        it('throws InternalServerError when findOne throws', async () => {
            database.models.ResetPasswordRequests.findOne.mockRejectedValue(new Error('db error'));
            await expect(service.verifyResetPasswordRequestReference('ref')).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('verifySocialMediaIdToken', () => {
        it('returns decoded token', async () => {
            const decoded = { uid: 'x' };
            ssoAuthentication.verifyIdToken.mockResolvedValue(decoded);
            const result = await service.verifySocialMediaIdToken('id-token');
            expect(result).toBe(decoded);
            expect(ssoAuthentication.verifyIdToken).toHaveBeenCalledWith('id-token');
        });

        it('throws InternalServerError when verifyIdToken throws', async () => {
            ssoAuthentication.verifyIdToken.mockRejectedValue(new Error('invalid'));
            await expect(service.verifySocialMediaIdToken('bad')).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('generateFirebaseCustomAuthToken', () => {
        it('returns custom token', async () => {
            ssoAuthentication.createCustomToken.mockResolvedValue('firebase-token');
            const result = await service.generateFirebaseCustomAuthToken(42);
            expect(result).toBe('firebase-token');
            expect(ssoAuthentication.createCustomToken).toHaveBeenCalledWith('42');
        });

        it('throws InternalServerError when createCustomToken throws', async () => {
            ssoAuthentication.createCustomToken.mockRejectedValue(new Error('firebase error'));
            await expect(service.generateFirebaseCustomAuthToken(1)).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('setupTwoFactorAuthentication', () => {
        it('returns twofa_secret and qr_code', () => {
            twoFA.generateSecret.mockReturnValue('secret');
            twoFA.generateQRCodeUri.mockReturnValue('otpauth://...');
            twoFA.generateQRCodeImage.mockReturnValue('base64image');
            const user = { email: 'u@t.com' };
            const result = service.setupTwoFactorAuthentication(user);
            expect(result).toEqual({ twofa_secret: 'secret', qr_code: 'base64image' });
            expect(twoFA.generateSecret).toHaveBeenCalled();
            expect(twoFA.generateQRCodeUri).toHaveBeenCalledWith('secret', 'u@t.com');
        });

        it('throws InternalServerError when twoFA methods throw', () => {
            twoFA.generateSecret.mockImplementation(() => {
                throw new Error('2fa error');
            });
            expect(() => service.setupTwoFactorAuthentication({ email: 'u@t.com' })).toThrow(exceptions.InternalServerError);
        });
    });

    describe('verifySetupTwoFactorAuthentication', () => {
        it('throws BadRequest when verifyCode returns false', async () => {
            twoFA.verifyCode.mockReturnValue(false);
            keyManager.getActiveKey.mockReturnValue({ keyId: 'k1', key: 'key' });
            keyManager.encrypt.mockReturnValue({ ciphertext: 'c', iv: 'i', tag: 't' });
            const user = { update: jest.fn().mockResolvedValue({}), encrypt_meta: {} };
            await expect(service.verifySetupTwoFactorAuthentication(user, 'secret', '123456')).rejects.toThrow(exceptions.BadRequest);
            await expect(service.verifySetupTwoFactorAuthentication(user, 'secret', '123456')).rejects.toThrow(
                'Invalid two-factor authentication code.',
            );
        });

        it('calls user.update and returns when verifyCode returns true', async () => {
            twoFA.verifyCode.mockReturnValue(true);
            keyManager.getActiveKey.mockReturnValue({ keyId: 'k1', key: 'key' });
            keyManager.encrypt.mockReturnValue({ ciphertext: 'c', iv: 'i', tag: 't' });
            const updated = {};
            const user = { update: jest.fn().mockResolvedValue(updated), encrypt_meta: {} };
            const result = await service.verifySetupTwoFactorAuthentication(user, 'secret', '123456');
            expect(result).toBe(updated);
            expect(user.update).toHaveBeenCalledWith({
                twofa_secret: 'c',
                encrypt_meta: {
                    twofa_secret: { iv: 'i', tag: 't', kid: 'k1' },
                },
            });
        });
    });

    describe('verifyTwoFactorAuthentication', () => {
        it('returns result of twoFA.verifyCode', async () => {
            keyManager.getKeyById.mockReturnValue({ key: 'key' });
            keyManager.decrypt.mockReturnValue('decrypted-secret');
            twoFA.verifyCode.mockReturnValue(true);
            const user = {
                twofa_secret: 'cipher',
                encrypt_meta: { twofa_secret: { kid: 'k1', iv: 'i', tag: 't' } },
            };
            const result = await service.verifyTwoFactorAuthentication(user, '123456');
            expect(result).toBe(true);
            expect(keyManager.decrypt).toHaveBeenCalledWith('key', 'cipher', 'i', 't');
            expect(twoFA.verifyCode).toHaveBeenCalledWith('decrypted-secret', '123456');
        });

        it('throws InternalServerError when decrypt or verify fails', async () => {
            keyManager.getKeyById.mockReturnValue({ key: 'key' });
            keyManager.decrypt.mockImplementation(() => {
                throw new Error('decrypt error');
            });
            const user = {
                twofa_secret: 'cipher',
                encrypt_meta: { twofa_secret: { kid: 'k1', iv: 'i', tag: 't' } },
            };
            await expect(service.verifyTwoFactorAuthentication(user, '123456')).rejects.toThrow(exceptions.InternalServerError);
        });
    });
});
