import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Forgot Password Feature (v1)', () => {
    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');
    });

    describe('POST /api/v1/forgot-password/app', () => {
        it('should return 400 when email is missing', async () => {
            const res = await app.post('/api/v1/forgot-password/app').send({});

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when email format is invalid', async () => {
            const res = await app.post('/api/v1/forgot-password/app').send({ email: 'not-an-email' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when account does not exist', async () => {
            const res = await app.post('/api/v1/forgot-password/app').send({
                email: 'nonexistent@example.com',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 200 when email exists and is not SSO', async () => {
            const user = await userFactory.create();
            await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });

            const res = await app.post('/api/v1/forgot-password/app').send({ email: user.email });

            expect(res.statusCode).toBe(200);
        });
    });

    describe('POST /api/v1/forgot-password/reset', () => {
        it('should return 400 when email is missing', async () => {
            const res = await app.post('/api/v1/forgot-password/reset').send({
                otp: '123456',
                password: 'NewPassword1!',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when otp is missing', async () => {
            const res = await app.post('/api/v1/forgot-password/reset').send({
                email: 'user@example.com',
                password: 'NewPassword1!',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when password is missing', async () => {
            const res = await app.post('/api/v1/forgot-password/reset').send({
                email: 'user@example.com',
                otp: '123456',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when password does not meet strength requirements', async () => {
            const res = await app.post('/api/v1/forgot-password/reset').send({
                email: 'user@example.com',
                otp: '123456',
                password: 'weak',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });
    });
});
