import app, { database } from '../../../core/app-test.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Schedule Feature', () => {
    let adminToken;
    let adminUserId;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.Schedules.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER });
        adminUserId = admin.id;
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    const auth = () => ({ Authorization: `Bearer ${adminToken}` });

    const buildPayload = (overrides = {}) => ({
        timezone: 'UTC',
        availabilities: [{ day: 1, starts_at: '09:00:00', ends_at: '17:00:00' }],
        ...overrides,
    });

    describe('Unauthorized access', () => {
        it('returns 401 for POST without Authorization', async () => {
            const res = await app.post('/api/admin/schedules').send(buildPayload());

            expect(res.statusCode).toBe(401);
        });

        it('returns 401 for GET list without Authorization', async () => {
            const res = await app.get('/api/admin/schedules');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/admin/schedules', () => {
        it('returns 404 when the admin has no schedules', async () => {
            const res = await app.get('/api/admin/schedules').set(auth());

            expect(res.statusCode).toBe(404);
        });

        it('returns 200 and includes schedules owned by the admin', async () => {
            const createRes = await app
                .post('/api/admin/schedules')
                .set(auth())
                .send(buildPayload({ description: 'Listed' }));
            expect(createRes.statusCode).toBe(201);

            const res = await app.get('/api/admin/schedules').set(auth());

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.some((row) => row.id === createRes.body.id)).toBe(true);
        });
    });

    describe('POST /api/admin/schedules', () => {
        it('returns 201, response body, and persists schedule for the authenticated admin', async () => {
            const payload = buildPayload({ description: 'Clinic hours' });
            const res = await app.post('/api/admin/schedules').set(auth()).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toMatchObject({
                user_id: adminUserId,
                timezone: 'UTC',
                description: 'Clinic hours',
                is_active: true,
            });
            expect(res.body.availabilities[0]).toMatchObject({
                day: 1,
                starts_at: '09:00:00',
                ends_at: '17:00:00',
            });

            const row = await database.models.Schedules.findByPk(res.body.id);
            expect(row).not.toBeNull();
            expect(row.user_id).toBe(adminUserId);
            expect(row.timezone).toBe('UTC');
            expect(row.description).toBe('Clinic hours');
            expect(row.is_active).toBe(true);
            expect(row.availabilities).toEqual([{ day: 1, starts_at: '09:00:00', ends_at: '17:00:00' }]);
        });

        it('persists optional date_start and date_end', async () => {
            const payload = buildPayload({
                date_start: '2026-06-01',
                date_end: '2026-08-31',
            });
            const res = await app.post('/api/admin/schedules').set(auth()).send(payload);

            expect(res.statusCode).toBe(201);

            const row = await database.models.Schedules.findByPk(res.body.id);
            expect(row.date_start).toBe('2026-06-01');
            expect(row.date_end).toBe('2026-08-31');
        });

        it('returns 400 when date_start is sent without date_end', async () => {
            const payload = buildPayload({ date_start: '2026-06-01' });
            delete payload.date_end;

            const res = await app.post('/api/admin/schedules').set(auth()).send(payload);

            expect(res.statusCode).toBe(400);
        });

        it('returns 400 when timezone is missing', async () => {
            const payload = buildPayload();
            delete payload.timezone;

            const res = await app.post('/api/admin/schedules').set(auth()).send(payload);

            expect(res.statusCode).toBe(400);
        });

        it('returns 409 when a second active schedule overlaps bounded windows', async () => {
            const first = await app
                .post('/api/admin/schedules')
                .set(auth())
                .send(
                    buildPayload({
                        date_start: '2026-01-01',
                        date_end: '2026-03-31',
                    }),
                );
            expect(first.statusCode).toBe(201);

            const second = await app
                .post('/api/admin/schedules')
                .set(auth())
                .send(
                    buildPayload({
                        date_start: '2026-03-01',
                        date_end: '2026-05-31',
                    }),
                );

            expect(second.statusCode).toBe(409);
        });

        it('returns 409 when creating an unbounded active schedule while another active schedule exists', async () => {
            const first = await app.post('/api/admin/schedules').set(auth()).send(buildPayload());
            expect(first.statusCode).toBe(201);

            const second = await app
                .post('/api/admin/schedules')
                .set(auth())
                .send(buildPayload({ description: 'Second' }));

            expect(second.statusCode).toBe(409);
        });
    });

    describe('GET /api/admin/schedules/:id', () => {
        it('returns 200 and schedule when id exists', async () => {
            const createRes = await app
                .post('/api/admin/schedules')
                .set(auth())
                .send(buildPayload({ timezone: 'America/New_York' }));

            expect(createRes.statusCode).toBe(201);
            const scheduleId = createRes.body.id;

            const res = await app.get(`/api/admin/schedules/${scheduleId}`).set(auth());

            expect(res.statusCode).toBe(200);
            expect(res.body).toMatchObject({
                id: scheduleId,
                timezone: 'America/New_York',
                user_id: adminUserId,
            });
            expect(res.body).toHaveProperty('availabilities');
        });

        it('returns 400 when schedule id does not exist', async () => {
            const res = await app.get('/api/admin/schedules/999999').set(auth());

            expect(res.statusCode).toBe(400);
        });
    });

    describe('PUT /api/admin/schedules/:id', () => {
        it('returns 200, updates fields, and persists changes', async () => {
            const createRes = await app.post('/api/admin/schedules').set(auth()).send(buildPayload());

            expect(createRes.statusCode).toBe(201);
            const scheduleId = createRes.body.id;

            const updatePayload = {
                timezone: 'UTC',
                availabilities: [{ day: 2, starts_at: '10:00:00', ends_at: '18:00:00' }],
                description: 'Updated',
                date_start: '2026-04-01',
                date_end: '2026-04-30',
            };

            const res = await app.put(`/api/admin/schedules/${scheduleId}`).set(auth()).send(updatePayload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toMatchObject({
                id: scheduleId,
                description: 'Updated',
            });
            expect(res.body.availabilities[0]).toMatchObject({ starts_at: '10:00:00', ends_at: '18:00:00' });

            const row = await database.models.Schedules.findByPk(scheduleId);
            expect(row.description).toBe('Updated');
            expect(row.date_start).toBe('2026-04-01');
            expect(row.date_end).toBe('2026-04-30');
        });

        it('returns 400 when schedule id does not exist', async () => {
            const res = await app
                .put('/api/admin/schedules/999999')
                .set(auth())
                .send(buildPayload({ description: 'Nope' }));

            expect(res.statusCode).toBe(400);
        });
    });

    describe('DELETE /api/admin/schedules/:id', () => {
        it('returns 200 and removes the schedule row', async () => {
            const createRes = await app.post('/api/admin/schedules').set(auth()).send(buildPayload());

            expect(createRes.statusCode).toBe(201);
            const scheduleId = createRes.body.id;

            const res = await app.delete(`/api/admin/schedules/${scheduleId}`).set(auth());

            expect(res.statusCode).toBe(200);
            expect(res.body).toEqual({ msg: 'Successfully removed schedule.' });

            const row = await database.models.Schedules.findByPk(scheduleId);
            expect(row).toBeNull();
        });

        it('returns 400 when schedule id does not exist', async () => {
            const res = await app.delete('/api/admin/schedules/999999').set(auth());

            expect(res.statusCode).toBe(400);
        });
    });
});
