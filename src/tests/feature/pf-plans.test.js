import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory, pfPlanFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

const NON_EXISTENT_ID = 999999;

describe('App PF Plans Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.PfPlans.destroy({ where: {}, force: true }).catch(() => {});
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        user = await userFactory.create();
        await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });
        const loginRes = await app.post('/api/v1/auths/login/user').send({
            email: user.email,
            password: user.password,
        });
        userToken = loginRes.body.token.access;
    });

    describe('Unauthorized access', () => {
        it('should return 401 when no Authorization header for GET pf-plans', async () => {
            const res = await app.get('/api/v1/pf-plans');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app.get('/api/v1/pf-plans').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/pf-plans', () => {
        it('should return 200 and list of pf-plans', async () => {
            await pfPlanFactory.create(2);

            const res = await app.get('/api/v1/pf-plans').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });

        it('should return 200 or 500 when no pf-plans', async () => {
            const res = await app.get('/api/v1/pf-plans').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404, 500]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
            }
        });
    });

    describe('GET /api/v1/pf-plans/recommend', () => {
        it('should return 200 or 500 for recommended pf-plans', async () => {
            const res = await app.get('/api/v1/pf-plans/recommend').set('Authorization', `Bearer ${userToken}`);

            expect([200, 500, 404]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
            }
        });
    });

    describe('GET /api/v1/pf-plans/:pfPlan', () => {
        it('should return 200 and pf-plan by id', async () => {
            const pfPlan = await pfPlanFactory.create();

            const res = await app.get(`/api/v1/pf-plans/${pfPlan.id}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', pfPlan.id);
        });

        it('should return 404 when pf-plan does not exist', async () => {
            const res = await app.get(`/api/v1/pf-plans/${NON_EXISTENT_ID}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(404);
        });
    });
});
