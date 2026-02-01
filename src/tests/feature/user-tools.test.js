import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App User Tools Feature', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        try {
            await database.models.UserTools.unscoped().destroy({ where: {}, force: true });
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
    });

    describe('Unauthorized access', () => {
        it('should return 401 when no Authorization header', async () => {
            const res = await app.get('/api/v1/user-tools');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app
                .get('/api/v1/user-tools')
                .set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/user-tools', () => {
        it('should get user tools with defaults when none exist', async () => {
            const res = await app.get('/api/v1/user-tools').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body.data).toHaveProperty('user_id', user.id);
            expect(res.body.data).toHaveProperty('bladder_diary_enabled', false);
            expect(res.body.data).toHaveProperty('bowel_diary_enabled', false);
            expect(res.body.data).toHaveProperty('created_at');
            expect(res.body.data).toHaveProperty('updated_at');
        });
    });

    describe('PUT /api/v1/user-tools', () => {
        it('should create and update user tools', async () => {
            const res = await app
                .put('/api/v1/user-tools')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ bladder_diary_enabled: true, bowel_diary_enabled: false });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body.data).toHaveProperty('bladder_diary_enabled', true);
            expect(res.body.data).toHaveProperty('bowel_diary_enabled', false);
        });

        it('should update existing user tools', async () => {
            await app
                .put('/api/v1/user-tools')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ bladder_diary_enabled: true, bowel_diary_enabled: false });

            const res = await app
                .put('/api/v1/user-tools')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ bladder_diary_enabled: false, bowel_diary_enabled: true });

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveProperty('bladder_diary_enabled', false);
            expect(res.body.data).toHaveProperty('bowel_diary_enabled', true);
        });

        it('should return 400 when bladder_diary_enabled is not boolean', async () => {
            const res = await app
                .put('/api/v1/user-tools')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ bladder_diary_enabled: 'invalid' });

            expect(res.statusCode).toBe(400);
        });

        it('should return 400 when bowel_diary_enabled is not boolean', async () => {
            const res = await app
                .put('/api/v1/user-tools')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ bowel_diary_enabled: 123 });

            expect(res.statusCode).toBe(400);
        });
    });
});
