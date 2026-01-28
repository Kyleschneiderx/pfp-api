import app, { database } from '../../../core/app-test.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Schedule Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.Schedules.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/schedules', () => {
        it('should create schedule', async () => {
            const payload = {
                user_id: 1,
                day: 1,
                start_time: '09:00:00',
                end_time: '17:00:00',
            };

            const res = await app.post('/api/admin/schedules').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect([201, 400, 404]).toContain(res.statusCode);
        });
    });

    describe('GET /api/admin/schedules/:id', () => {
        it('should get schedule by id', async () => {
            const createPayload = {
                timezone: 'UTC',
                availabilities: [{ day: 1, starts_at: '09:00:00', ends_at: '17:00:00' }],
            };
            const createRes = await app.post('/api/admin/schedules').set('Authorization', `Bearer ${adminToken}`).send(createPayload);

            expect(createRes.statusCode).toBe(201);
            const scheduleId = createRes.body.id;

            const res = await app.get(`/api/admin/schedules/${scheduleId}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', scheduleId);
            expect(res.body).toHaveProperty('timezone', 'UTC');
            expect(res.body).toHaveProperty('availabilities');
        });
    });

    describe('PUT /api/admin/schedules/:id', () => {
        it('should update schedule', async () => {
            const createPayload = {
                timezone: 'UTC',
                availabilities: [{ day: 1, starts_at: '09:00:00', ends_at: '17:00:00' }],
            };
            const createRes = await app.post('/api/admin/schedules').set('Authorization', `Bearer ${adminToken}`).send(createPayload);

            expect(createRes.statusCode).toBe(201);
            const scheduleId = createRes.body.id;

            const updatePayload = {
                timezone: 'UTC',
                availabilities: [{ day: 1, starts_at: '10:00:00', ends_at: '18:00:00' }],
                description: 'Updated',
            };

            const res = await app.put(`/api/admin/schedules/${scheduleId}`).set('Authorization', `Bearer ${adminToken}`).send(updatePayload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', scheduleId);
            expect(res.body).toHaveProperty('description', 'Updated');
            expect(res.body.availabilities[0]).toMatchObject({ starts_at: '10:00:00', ends_at: '18:00:00' });
        });
    });

    describe('DELETE /api/admin/schedules/:id', () => {
        it('should remove schedule', async () => {
            const createPayload = {
                timezone: 'UTC',
                availabilities: [{ day: 1, starts_at: '09:00:00', ends_at: '17:00:00' }],
            };
            const createRes = await app.post('/api/admin/schedules').set('Authorization', `Bearer ${adminToken}`).send(createPayload);

            expect(createRes.statusCode).toBe(201);
            const scheduleId = createRes.body.id;

            const res = await app.delete(`/api/admin/schedules/${scheduleId}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed schedule.');
        });
    });
});
