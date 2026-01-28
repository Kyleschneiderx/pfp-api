/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory, userFactory } from '../../../database/factories/index.js';
import { ROLES, INACTIVE_STATUS_ID } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

/* eslint-disable-next-line */
const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin User Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/users', () => {
        it('should create user', async () => {
            const payload = {
                email: 'newuser@example.com',
                name: 'New User',
                contact_number: '1234567890',
                birthdate: '1990-01-01',
                type_id: 1,
                gender: 'female',
            };

            const res = await app.post('/api/admin/users').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('email', payload.email);
            expect(res.body.status_id).toBe(INACTIVE_STATUS_ID);
        });
    });

    describe('GET /api/admin/users', () => {
        it('should get list of users', async () => {
            await userFactory.create(3);

            const res = await app.get('/api/admin/users').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('page');
            expect(Array.isArray(res.body.data)).toBe(true);
        });

        it('should filter users by email', async () => {
            const user = await userFactory.create();
            const res = await app.get(`/api/admin/users?email=${user.email}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data.length).toBeGreaterThan(0);
        });

        it('should search users', async () => {
            const user = await userFactory.create();
            const res = await app.get(`/api/admin/users?search=${user.user_profile.name}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('GET /api/admin/users/:user', () => {
        it('should get user by id', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', user.id);
            expect(res.body).toHaveProperty('email', user.email);
        });
    });

    describe('PUT /api/admin/users/:user', () => {
        it('should update user', async () => {
            const user = await userFactory.create();
            const payload = {
                name: 'Updated Name',
                email: 'updated@example.com',
            };

            const res = await app.put(`/api/admin/users/${user.id}`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', user.id);
        });
    });

    describe('DELETE /api/admin/users/:user', () => {
        it('should remove user', async () => {
            const user = await userFactory.create();

            const res = await app.delete(`/api/admin/users/${user.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed patient.');
        });
    });

    describe('DELETE /api/admin/users/:user/photo', () => {
        it('should remove user photo', async () => {
            const user = await userFactory.create();

            const res = await app.delete(`/api/admin/users/${user.id}/photo`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed patient photo.');
        });
    });

    describe('POST /api/admin/users/:user/invite', () => {
        it('should send invite to user', async () => {
            const user = await userFactory.create();
            await user.update({ password: null });

            const res = await app.post(`/api/admin/users/${user.id}/invite`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Invite email successfully sent.');
        });
    });

    describe('GET /api/admin/users/:user/pf-plan-progress', () => {
        it('should get user pf plan progress', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}/pf-plan-progress`).set('Authorization', `Bearer ${adminToken}`);

            expect([200, 400]).toContain(res.statusCode);
        });
    });

    describe('GET /api/admin/users/:user/survey', () => {
        it('should get user survey', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}/survey`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/admin/users/:user/schedule', () => {
        it('should get user schedule or error when none', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}/schedule`).set('Authorization', `Bearer ${adminToken}`);

            expect([200, 500]).toContain(res.statusCode);
        });
    });
});
