import app, { database } from '../../../core/app-test.js';
import { adminUserFactory, userFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Account Feature', () => {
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

    describe('POST /api/admin/accounts', () => {
        it('should create admin account', async () => {
            const payload = {
                email: 'newadmin@example.com',
                name: 'New Admin',
                role_id: ROLES.ADMIN,
                password: 'password1W!',
            };

            const res = await app.post('/api/admin/accounts').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('email', payload.email);
        });

        it('should create provider account', async () => {
            const payload = {
                email: 'provider@example.com',
                name: 'New Provider',
                role_id: ROLES.PROVIDER,
                password: 'password1W!',
            };

            const res = await app.post('/api/admin/accounts').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('email', payload.email);
        });
    });

    describe('GET /api/admin/accounts', () => {
        it('should get list of accounts', async () => {
            await adminUserFactory.create(2, { role_id: ROLES.ADMIN });

            const res = await app.get('/api/admin/accounts').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('page');
            expect(res.body).toHaveProperty('page_items');
            expect(Array.isArray(res.body.data)).toBe(true);
        });

        it('should paginate accounts', async () => {
            await adminUserFactory.create(5, { role_id: ROLES.ADMIN });

            const res = await app.get('/api/admin/accounts?page=1&page_items=2').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data.length).toBeLessThanOrEqual(2);
        });
    });

    describe('GET /api/admin/accounts/:user', () => {
        it('should get account by id', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.get(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', account.id);
            expect(res.body).toHaveProperty('email', account.email);
        });
    });

    describe('PUT /api/admin/accounts/:user', () => {
        it('should update account', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            await account.reload({ include: ['user_profile'] });
            const payload = {
                name: 'Updated Name',
                email: account.email,
                role_id: ROLES.ADMIN,
            };

            const res = await app.put(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', account.id);
        });
    });

    describe('DELETE /api/admin/accounts/:user', () => {
        it('should remove account', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.delete(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed account.');
        });
    });

    describe('PUT /api/admin/accounts/:user/change-password', () => {
        it('should change account password', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const payload = {
                password: 'newpassword1W!',
            };

            const res = await app.put(`/api/admin/accounts/${account.id}/change-password`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', account.id);
        });
    });

    describe('GET /api/admin/accounts/:user/permissions', () => {
        it('should get account permissions', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.get(`/api/admin/accounts/${account.id}/permissions`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('PUT /api/admin/accounts/:user/permissions/:permission', () => {
        it('should update account permission', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const payload = {
                is_active: true,
            };

            const res = await app.put(`/api/admin/accounts/${account.id}/permissions/1`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('DELETE /api/admin/accounts/:user/reset-2fa', () => {
        it('should reset two-factor authentication', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.delete(`/api/admin/accounts/${account.id}/reset-2fa`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Two-factor authentication successfully reset.');
        });
    });

    describe('GET /api/admin/accounts/:user/schedule', () => {
        it('should get account schedule', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.get(`/api/admin/accounts/${account.id}/schedule`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });
});
