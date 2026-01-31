/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory, userFactory, bowelDiaryFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

/* eslint-disable-next-line */
const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Bowel Diary Feature', () => {
    let adminToken;
    let patientUser;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        try {
            await database.models.BowelDiaryEntries.unscoped().destroy({ where: {}, force: true });
        } catch (_) {
            // table may not exist or empty
        }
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

        patientUser = await userFactory.create();
    });

    describe('GET /api/admin/bowel-diaries', () => {
        it('should get list of bowel diary entries', async () => {
            await bowelDiaryFactory.create(2, { user_id: patientUser.id });
            const res = await app.get('/api/admin/bowel-diaries').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('page');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });
    });

    describe('GET /api/admin/bowel-diaries/:bowelDiary', () => {
        it('should get bowel diary entry by id', async () => {
            const entry = await bowelDiaryFactory.create(1, { user_id: patientUser.id });
            const res = await app.get(`/api/admin/bowel-diaries/${entry.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', entry.id);
            expect(res.body).toHaveProperty('user_id', patientUser.id);
        });
    });

    describe('DELETE /api/admin/bowel-diaries/:bowelDiary', () => {
        it('should remove bowel diary entry', async () => {
            const entry = await bowelDiaryFactory.create(1, { user_id: patientUser.id });
            const res = await app.delete(`/api/admin/bowel-diaries/${entry.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed bowel diary entry.');
        });
    });

    describe('POST /api/admin/bowel-diaries not available', () => {
        it('should return 404 for POST', async () => {
            const res = await app.post('/api/admin/bowel-diaries').set('Authorization', `Bearer ${adminToken}`).send({
                diary_date: new Date().toISOString().slice(0, 10),
                time_slots: [],
            });

            expect(res.statusCode).toBe(404);
        });
    });

    describe('PUT /api/admin/bowel-diaries not available', () => {
        it('should return 404 for PUT (upsert)', async () => {
            const res = await app
                .put('/api/admin/bowel-diaries')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ diary_date: new Date().toISOString().slice(0, 10), time_slots: [] });

            expect(res.statusCode).toBe(404);
        });

        it('should return 404 for PUT by id', async () => {
            const entry = await bowelDiaryFactory.create(1, { user_id: patientUser.id });
            const res = await app
                .put(`/api/admin/bowel-diaries/${entry.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ diary_date: new Date().toISOString().slice(0, 10), time_slots: [] });

            expect(res.statusCode).toBe(404);
        });
    });
});
