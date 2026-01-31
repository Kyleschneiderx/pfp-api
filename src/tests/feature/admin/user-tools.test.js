/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory, userFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

/* eslint-disable-next-line */
const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin User Tools Feature', () => {
    let adminToken;
    let patientUser;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        try {
            await database.models.UserTools.unscoped().destroy({ where: {}, force: true });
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

    describe('GET /api/admin/user-tools', () => {
        it('should get patient user tools with defaults', async () => {
            const res = await app
                .get(`/api/admin/user-tools?user_id=${patientUser.id}`)
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body.data).toHaveProperty('user_id', patientUser.id);
            expect(res.body.data).toHaveProperty('bladder_diary_enabled', false);
            expect(res.body.data).toHaveProperty('bowel_diary_enabled', false);
        });

        it('should return 400 when user_id missing', async () => {
            const res = await app.get('/api/admin/user-tools').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(400);
        });
    });

    describe('PUT /api/admin/user-tools', () => {
        it('should update patient user tools', async () => {
            const res = await app
                .put('/api/admin/user-tools')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ user_id: patientUser.id, bladder_diary_enabled: true, bowel_diary_enabled: true });

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveProperty('bladder_diary_enabled', true);
            expect(res.body.data).toHaveProperty('bowel_diary_enabled', true);
        });

        it('should return 400 when user_id missing', async () => {
            const res = await app
                .put('/api/admin/user-tools')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ bladder_diary_enabled: true });

            expect(res.statusCode).toBe(400);
        });
    });
});
