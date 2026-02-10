import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory, bowelDiaryFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

const NON_EXISTENT_ID = 999999;

describe('App Bowel Diary Feature', () => {
    let userToken;
    let user;
    let otherUser;
    let otherUserToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        try {
            await database.models.BowelDiaryEntries.unscoped().destroy({ where: {}, force: true });
        } catch (_) {
            // table may not exist or empty
        }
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
        userToken = loginRes.body.token.access;

        otherUser = await userFactory.create();
        await database.models.UserRoles.create({ user_id: otherUser.id, role_id: ROLES.USER });
        const otherLoginRes = await app.post('/api/v1/auths/login/user').send({
            email: otherUser.email,
            password: otherUser.password,
        });
        otherUserToken = otherLoginRes.body.token.access;
    });

    describe('Unauthorized access', () => {
        it('should return 401 when no Authorization header', async () => {
            const res = await app.put('/api/v1/bowel-diaries').send({ diary_date: '1999-06-15', time_slots: [] });

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app
                .put('/api/v1/bowel-diaries')
                .set('Authorization', 'Bearer invalid-token')
                .send({ diary_date: '1999-06-15', time_slots: [] });

            expect(res.statusCode).toBe(401);
        });
    });

    describe('PUT /api/v1/bowel-diaries (upsert)', () => {
        it('should create bowel diary entry when no entry for date', async () => {
            const diaryDate = '1999-06-15';
            const payload = { diary_date: diaryDate, time_slots: [] };
            const res = await app.put('/api/v1/bowel-diaries').set('Authorization', `Bearer ${userToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('user_id', user.id);
            expect(res.body).toHaveProperty('diary_date');
            expect(Array.isArray(res.body.time_slots)).toBe(true);
        });

        it('should update bowel diary entry when entry exists for date', async () => {
            const diaryDate = new Date().toISOString().slice(0, 10);
            await bowelDiaryFactory.create(1, { user_id: user.id, diary_date: diaryDate });
            const payload = { diary_date: diaryDate, time_slots: [], woke_up_at: '07:00' };
            const res = await app.put('/api/v1/bowel-diaries').set('Authorization', `Bearer ${userToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('woke_up_at', '07:00');
        });

        it('should return 400 when diary_date missing', async () => {
            const res = await app.put('/api/v1/bowel-diaries').set('Authorization', `Bearer ${userToken}`).send({});

            expect(res.statusCode).toBe(400);
        });

        it('should return 400 when diary_date is invalid', async () => {
            const res = await app
                .put('/api/v1/bowel-diaries')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ diary_date: 'not-a-date', time_slots: [] });

            expect(res.statusCode).toBe(400);
        });

        it('should return 400 when woke_up_at format is invalid', async () => {
            const res = await app
                .put('/api/v1/bowel-diaries')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ diary_date: '1999-06-15', time_slots: [], woke_up_at: '25:99' });

            expect(res.statusCode).toBe(400);
        });

        it('should return 400 when went_to_sleep_at format is invalid', async () => {
            const res = await app
                .put('/api/v1/bowel-diaries')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ diary_date: '1999-06-15', time_slots: [], went_to_sleep_at: 'invalid' });

            expect(res.statusCode).toBe(400);
        });

        it('should return 400 when time_slots is not an array', async () => {
            const res = await app
                .put('/api/v1/bowel-diaries')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ diary_date: '1999-06-15', time_slots: 'not-array' });

            expect(res.statusCode).toBe(400);
        });
    });

    describe('GET /api/v1/bowel-diaries', () => {
        it('should get list of own entries', async () => {
            await bowelDiaryFactory.create(2, { user_id: user.id });
            const res = await app.get('/api/v1/bowel-diaries').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('page');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });
    });

    describe('GET /api/v1/bowel-diaries/:bowelDiary', () => {
        it('should get own entry', async () => {
            const entry = await bowelDiaryFactory.create(1, { user_id: user.id });
            const res = await app.get(`/api/v1/bowel-diaries/${entry.id}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', entry.id);
            expect(res.body).toHaveProperty('user_id', user.id);
        });

        it('should return 403 when accessing other user entry', async () => {
            const entry = await bowelDiaryFactory.create(1, { user_id: otherUser.id });
            const res = await app.get(`/api/v1/bowel-diaries/${entry.id}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(403);
        });

        it('should return 404 when entry does not exist', async () => {
            const res = await app.get(`/api/v1/bowel-diaries/${NON_EXISTENT_ID}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(404);
        });
    });

    describe('DELETE /api/v1/bowel-diaries/:bowelDiary', () => {
        it('should remove own entry', async () => {
            const entry = await bowelDiaryFactory.create(1, { user_id: user.id });
            const res = await app.delete(`/api/v1/bowel-diaries/${entry.id}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed bowel diary entry.');
        });

        it('should return 403 when deleting other user entry', async () => {
            const entry = await bowelDiaryFactory.create(1, { user_id: otherUser.id });
            const res = await app.delete(`/api/v1/bowel-diaries/${entry.id}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(403);
        });

        it('should return 404 when entry does not exist', async () => {
            const res = await app.delete(`/api/v1/bowel-diaries/${NON_EXISTENT_ID}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(404);
        });
    });
});
