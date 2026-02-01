import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Auth Feature (v1)', () => {
    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');
    });

    describe('POST /api/v1/auths/login/user', () => {
        it('should return 200 and user and token when credentials are valid', async () => {
            const user = await userFactory.create();
            await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });

            const res = await app.post('/api/v1/auths/login/user').send({
                email: user.email,
                password: user.password,
            });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('user');
            expect(res.body).toHaveProperty('token');
            expect(res.body.user).toHaveProperty('id', user.id);
            expect(res.body.user).toHaveProperty('email', user.email);
            expect(res.body.token).toHaveProperty('access');
            expect(res.body.token).toHaveProperty('firestore');
        });

        it('should return 400 when email is missing', async () => {
            const res = await app.post('/api/v1/auths/login/user').send({ password: 'Password1!' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when password is missing', async () => {
            const user = await userFactory.create();
            await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });

            const res = await app.post('/api/v1/auths/login/user').send({ email: user.email });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when email format is invalid', async () => {
            const res = await app.post('/api/v1/auths/login/user').send({
                email: 'not-an-email',
                password: 'Password1!',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when password is incorrect', async () => {
            const user = await userFactory.create();
            await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });

            const res = await app.post('/api/v1/auths/login/user').send({
                email: user.email,
                password: 'WrongPassword1!',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when email does not exist', async () => {
            const res = await app.post('/api/v1/auths/login/user').send({
                email: 'nonexistent@example.com',
                password: 'Password1!',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });
    });
});
