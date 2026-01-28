import app, { database } from '../../../core/app-test.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Auth Feature', () => {
    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');
    });

    describe('POST /api/admin/auths/login', () => {
        it('should authenticate admin user', async () => {
            const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const payload = {
                email: admin.email,
                password: admin.password,
            };

            const res = await app.post('/api/admin/auths/login').send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('token');
            expect(res.body).toHaveProperty('user');
            expect(res.body).toHaveProperty('permissions');
            expect(res.body.token).toHaveProperty('access');
        });

        it('should return error on incorrect password', async () => {
            const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const payload = {
                email: admin.email,
                password: 'wrongpassword',
            };

            const res = await app.post('/api/admin/auths/login').send(payload);

            expect(res.statusCode).toBe(400);
        });

        it('should return error on incorrect email', async () => {
            const payload = {
                email: 'nonexistent@example.com',
                password: 'password1W!',
            };

            const res = await app.post('/api/admin/auths/login').send(payload);

            expect(res.statusCode).toBe(400);
        });
    });

    describe('GET /api/admin/auths/profile', () => {
        it('should get admin profile', async () => {
            const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: admin.email,
                password: admin.password,
            });

            const token = loginRes.body.token.access;

            const res = await app.get('/api/admin/auths/profile').set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('user');
            expect(res.body).toHaveProperty('permissions');
            expect(res.body.user.email).toBe(admin.email);
        });

        it('should return error without authentication', async () => {
            const res = await app.get('/api/admin/auths/profile');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/admin/auths/refresh', () => {
        it('should refresh token', async () => {
            const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: admin.email,
                password: admin.password,
            });

            const token = loginRes.body.token.access;

            const res = await app.get('/api/admin/auths/refresh').set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('token');
            expect(res.body.token).toHaveProperty('access');
        });
    });
});
