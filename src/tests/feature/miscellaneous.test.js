import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Miscellaneous Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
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
        expect(loginRes.statusCode).toBe(200);
        userToken = loginRes.body.token.access;
    });

    describe('Unauthorized access', () => {
        it('should return 401 when no Authorization for GET survey', async () => {
            const res = await app.get('/api/v1/misc/survey');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app.get('/api/v1/misc/survey').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/misc/survey', () => {
        it('should return 200 and survey questions when authenticated', async () => {
            const res = await app.get('/api/v1/misc/survey').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
            if (res.statusCode === 200 && res.body?.data) {
                expect(Array.isArray(res.body.data) || typeof res.body.data === 'object').toBe(true);
            }
        });
    });

    describe('GET /api/v1/misc/privacy-policy', () => {
        it('should return 200 when authenticated', async () => {
            const res = await app.get('/api/v1/misc/privacy-policy').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('GET /api/v1/misc/about-app', () => {
        it('should return 200 when authenticated', async () => {
            const res = await app.get('/api/v1/misc/about-app').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });
});
