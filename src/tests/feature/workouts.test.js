import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory, workoutFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

const NON_EXISTENT_ID = 999999;

describe('App Workouts Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.Workouts.destroy({ where: {}, force: true }).catch(() => {});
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
        it('should return 401 when no Authorization header', async () => {
            const res = await app.get('/api/v1/workouts');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app.get('/api/v1/workouts').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/workouts', () => {
        it('should return 200 and list of workouts', async () => {
            await workoutFactory.create(2);

            const res = await app.get('/api/v1/workouts').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });

        it('should return 200 or 404 when no workouts', async () => {
            const res = await app.get('/api/v1/workouts').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
            }
        });
    });

    describe('GET /api/v1/workouts/:workout', () => {
        it('should return 200 and workout by id', async () => {
            const workout = await workoutFactory.create();

            const res = await app.get(`/api/v1/workouts/${workout.id}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', workout.id);
            expect(res.body).toHaveProperty('name', workout.name);
        });

        it('should return 404 when workout does not exist', async () => {
            const res = await app.get(`/api/v1/workouts/${NON_EXISTENT_ID}`).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(404);
        });
    });
});
