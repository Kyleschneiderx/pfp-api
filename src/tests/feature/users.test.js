import { jest } from '@jest/globals';
import { faker } from '@faker-js/faker';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

const NON_EXISTENT_ID = 999999;

describe('App Users Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        user = await userFactory.create();
        await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });
        const loginRes = await app.post('/api/v1/auths/login/user').send({
            email: user.email,
            password: user.password,
        });
        expect(loginRes.statusCode).toBe(200);
        userToken = loginRes.body.token.access;
    });

    describe('POST /api/v1/users/signup', () => {
        it('should return 201 and user when signup with valid data', async () => {
            const payload = {
                email: faker.internet.email(),
                name: faker.person.fullName(),
                password: 'Password1!',
            };

            const res = await app.post('/api/v1/users/signup').send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('user');
            expect(res.body).toHaveProperty('token');
            expect(res.body.user).toHaveProperty('id');
            expect(res.body.user).toHaveProperty('email', payload.email);
            expect(res.body.user).not.toHaveProperty('password');
        });

        it('should return 400 when email is missing', async () => {
            const res = await app.post('/api/v1/users/signup').send({
                name: 'Test User',
                password: 'Password1!',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when name is missing', async () => {
            const res = await app.post('/api/v1/users/signup').send({
                email: faker.internet.email(),
                password: 'Password1!',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when password is missing', async () => {
            const res = await app.post('/api/v1/users/signup').send({
                email: faker.internet.email(),
                name: 'Test User',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when email already exists', async () => {
            const payload = {
                email: user.email,
                name: 'Test User',
                password: 'Password1!',
            };

            const res = await app.post('/api/v1/users/signup').send(payload);

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when password does not meet strength', async () => {
            const res = await app.post('/api/v1/users/signup').send({
                email: faker.internet.email(),
                name: 'Test User',
                password: 'weak',
            });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });
    });

    describe('Unauthorized access', () => {
        it('should return 401 when no Authorization for GET user', async () => {
            const res = await app.get(`/api/v1/users/${user.id}`);

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when invalid token for GET user', async () => {
            const res = await app.get(`/api/v1/users/${user.id}`).set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/users/:user', () => {
        it('should return 200 and self when accessing own id', async () => {
            const res = await app.get(`/api/v1/users/${user.id}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', user.id);
            expect(res.body).toHaveProperty('email', user.email);
            expect(res.body).not.toHaveProperty('password');
            expect(res.body).toHaveProperty('user_profile');
        });

        it('should return 400 or 403 when accessing other user id', async () => {
            const otherUser = await userFactory.create();
            await database.models.UserRoles.create({ user_id: otherUser.id, role_id: ROLES.USER });

            const res = await app.get(`/api/v1/users/${otherUser.id}`).set('Authorization', `Bearer ${userToken}`);

            expect([400, 403]).toContain(res.statusCode);
        });

        it('should return 404 when user does not exist', async () => {
            const res = await app.get(`/api/v1/users/${NON_EXISTENT_ID}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(404);
        });
    });

    describe('PUT /api/v1/users/:user', () => {
        it('should return 200 when updating own name', async () => {
            const newName = 'Updated Name';

            const res = await app
                .put(`/api/v1/users/${user.id}`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ name: newName });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', user.id);
            expect(res.body.user_profile).toHaveProperty('name', newName);
        });

        it('should return 403 or 200 when updating other user', async () => {
            const otherUser = await userFactory.create();
            await database.models.UserRoles.create({ user_id: otherUser.id, role_id: ROLES.USER });

            const res = await app
                .put(`/api/v1/users/${otherUser.id}`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ name: 'Hacked' });

            expect([200, 403]).toContain(res.statusCode);
        });

        it('should return 404 when user does not exist', async () => {
            const res = await app
                .put(`/api/v1/users/${NON_EXISTENT_ID}`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ name: 'Test' });

            expect(res.statusCode).toBe(404);
        });
    });

    describe('PUT /api/v1/users/:user/password', () => {
        it('should return 200 when changing password with valid old and new password', async () => {
            const newPassword = 'NewPassword1!';

            const res = await app
                .put(`/api/v1/users/${user.id}/password`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ old_password: user.password, password: newPassword });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Password successfully changed.');

            const loginWithOld = await app.post('/api/v1/auths/login/user').send({
                email: user.email,
                password: user.password,
            });
            expect(loginWithOld.statusCode).toBe(400);

            const loginWithNew = await app.post('/api/v1/auths/login/user').send({
                email: user.email,
                password: newPassword,
            });
            expect(loginWithNew.statusCode).toBe(200);
        });

        it('should return 400 when old password is incorrect', async () => {
            const res = await app
                .put(`/api/v1/users/${user.id}/password`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ old_password: 'WrongOld1!', password: 'NewPassword1!' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when old_password is missing', async () => {
            const res = await app
                .put(`/api/v1/users/${user.id}/password`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ password: 'NewPassword1!' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when new password does not meet strength', async () => {
            const res = await app
                .put(`/api/v1/users/${user.id}/password`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ old_password: user.password, password: 'weak' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 401 when no Authorization', async () => {
            const res = await app.put(`/api/v1/users/${user.id}/password`).send({
                old_password: user.password,
                password: 'NewPassword1!',
            });

            expect(res.statusCode).toBe(401);
        });

        it('should return 404 when user does not exist', async () => {
            const res = await app
                .put(`/api/v1/users/${NON_EXISTENT_ID}/password`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ old_password: user.password, password: 'NewPassword1!' });

            expect(res.statusCode).toBe(404);
        });
    });

    describe('DELETE /api/v1/users/delete-account', () => {
        it('should return 200 and prevent subsequent login with same credentials', async () => {
            const res = await app.delete('/api/v1/users/delete-account').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed account.');

            const loginRes = await app.post('/api/v1/auths/login/user').send({
                email: user.email,
                password: user.password,
            });
            expect(loginRes.statusCode).toBe(400);
        });

        it('should return 401 when no Authorization', async () => {
            const res = await app.delete('/api/v1/users/delete-account');

            expect(res.statusCode).toBe(401);
        });
    });
});
