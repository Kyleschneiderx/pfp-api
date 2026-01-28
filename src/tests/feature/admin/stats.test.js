/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({
    __esModule: true,
    default: mockFirebase,
}));

/* eslint-disable-next-line */
const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Stats Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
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
    });

    const now = new Date();
    const dateFrom = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const dateTo = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    describe('GET /api/admin/stats/user-summary', () => {
        it('should get user summary stats', async () => {
            const res = await app
                .get('/api/admin/stats/user-summary')
                .query({ date_from: dateFrom, date_to: dateTo })
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('GET /api/admin/stats/page-tracking', () => {
        it('should get page tracking stats', async () => {
            const res = await app
                .get('/api/admin/stats/page-tracking')
                .query({ date_from: dateFrom, date_to: dateTo })
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('GET /api/admin/stats/user-coach-prompt', () => {
        it('should get AI message stats', async () => {
            const res = await app
                .get('/api/admin/stats/user-coach-prompt')
                .query({ date_from: dateFrom, date_to: dateTo })
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('total');
            expect(res.body).toHaveProperty('stats');
            expect(typeof res.body.total).toBe('number');
            expect(res.body.stats).toEqual(expect.any(Object));
        });
    });
});
