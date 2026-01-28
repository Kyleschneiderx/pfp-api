import app, { database } from '../../../core/app-test.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Practice Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.Practices.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/practices', () => {
        it('should create practice', async () => {
            const payload = {
                name: 'Test Practice',
            };

            const res = await app.post('/api/admin/practices').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('name', payload.name);
        });
    });

    describe('GET /api/admin/practices', () => {
        it('should get list of practices', async () => {
            const payload = {
                name: 'Test Practice',
            };
            await app.post('/api/admin/practices').set('Authorization', `Bearer ${adminToken}`).send(payload);

            const res = await app.get('/api/admin/practices').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/admin/practices/:practice', () => {
        it('should get practice by id', async () => {
            const payload = {
                name: 'Test Practice',
            };
            const createRes = await app.post('/api/admin/practices').set('Authorization', `Bearer ${adminToken}`).send(payload);
            const practiceId = createRes.body.id;

            const res = await app.get(`/api/admin/practices/${practiceId}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', practiceId);
        });
    });

    describe('PUT /api/admin/practices/:practice', () => {
        it('should update practice', async () => {
            const payload = {
                name: 'Test Practice',
            };
            const createRes = await app.post('/api/admin/practices').set('Authorization', `Bearer ${adminToken}`).send(payload);
            const practiceId = createRes.body.id;

            const updatePayload = {
                name: 'Updated Practice',
            };

            const res = await app.put(`/api/admin/practices/${practiceId}`).set('Authorization', `Bearer ${adminToken}`).send(updatePayload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', practiceId);
        });
    });

    describe('DELETE /api/admin/practices/:practice', () => {
        it('should remove practice', async () => {
            const payload = {
                name: 'Test Practice',
            };
            const createRes = await app.post('/api/admin/practices').set('Authorization', `Bearer ${adminToken}`).send(payload);
            const practiceId = createRes.body.id;

            const res = await app.delete(`/api/admin/practices/${practiceId}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed practice.');
        });
    });
});
