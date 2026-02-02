import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Selections Feature (v1)', () => {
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
        userToken = loginRes.body.token.access;
    });

    describe('GET /api/v1/selections', () => {
        it('should return 401 when no Authorization header', async () => {
            const res = await app.get('/api/v1/selections');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app.get('/api/v1/selections').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });

        it('should return 200 and data when authenticated', async () => {
            const res = await app.get('/api/v1/selections').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(typeof res.body.data).toBe('object');
        });

        it('should return 200 with filtered selections when query param provided', async () => {
            const res = await app
                .get('/api/v1/selections')
                .query({ select: ['account_type', 'user_type'] })
                .set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
        });
    });
});
