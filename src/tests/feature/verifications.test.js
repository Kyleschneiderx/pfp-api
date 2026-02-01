import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Verifications Feature (v1)', () => {
    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.VerificationCodes.destroy({ where: {} });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');
    });

    describe('POST /api/v1/verifications/otp', () => {
        it('should return 400 when email is missing', async () => {
            const res = await app.post('/api/v1/verifications/otp').send({});

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when email format is invalid', async () => {
            const res = await app.post('/api/v1/verifications/otp').send({ email: 'not-an-email' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 200 when email is valid', async () => {
            const res = await app.post('/api/v1/verifications/otp').send({ email: 'test@example.com' });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg');
            const codeCount = await database.models.VerificationCodes.count({
                where: { email: 'test@example.com' },
            });
            expect(codeCount).toBe(1);
        });
    });

    describe('POST /api/v1/verifications/otp/verify', () => {
        it('should return 400 when otp is missing', async () => {
            const res = await app.post('/api/v1/verifications/otp/verify').send({ email: 'test@example.com' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when email is missing', async () => {
            const res = await app.post('/api/v1/verifications/otp/verify').send({ otp: '123456' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when otp is not 6 characters', async () => {
            const res = await app.post('/api/v1/verifications/otp/verify').send({
                email: 'test@example.com',
                otp: '12345',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 or 422 when otp is invalid', async () => {
            await database.models.VerificationCodes.create({
                email: 'test@example.com',
                code: '111111',
            });

            const res = await app.post('/api/v1/verifications/otp/verify').send({
                email: 'test@example.com',
                otp: '999999',
            });

            expect([400, 422]).toContain(res.statusCode);
        });

        it('should return 204 when otp is valid', async () => {
            const code = '123456';
            await database.models.VerificationCodes.create({
                email: 'test@example.com',
                code,
            });

            const res = await app.post('/api/v1/verifications/otp/verify').send({
                email: 'test@example.com',
                otp: code,
            });

            expect(res.statusCode).toBe(204);
        });
    });

    describe('GET /api/v1/verifications/exist/email/:email', () => {
        it('should return 400 when email does not exist', async () => {
            const res = await app.get('/api/v1/verifications/exist/email/nonexistent@example.com');

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 200 with invited_email false when user has password', async () => {
            const user = await userFactory.create();
            await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });

            const res = await app.get(`/api/v1/verifications/exist/email/${encodeURIComponent(user.email)}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('invited_email', false);
            expect(res.body).toHaveProperty('invited_user_id', null);
            expect(res.body).toHaveProperty('token', null);
        });

        it('should return 200 with invited_email true and token when user is invited', async () => {
            const invitedUser = await database.models.Users.create(
                {
                    email: 'invited@example.com',
                    password: null,
                    account_type_id: 2,
                    type_id: 2,
                    status_id: 1,
                    user_profile: {
                        name: 'Invited User',
                    },
                },
                {
                    include: [{ model: database.models.UserProfiles, as: 'user_profile' }],
                },
            );

            const res = await app.get('/api/v1/verifications/exist/email/invited@example.com');

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('invited_email', true);
            expect(res.body).toHaveProperty('invited_user_id', invitedUser.id);
            expect(res.body).toHaveProperty('token');
        });
    });
});
