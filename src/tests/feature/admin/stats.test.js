import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory, userFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({
    __esModule: true,
    default: mockFirebase,
}));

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

    describe('GET /api/admin/stats/promo-code', () => {
        beforeEach(async () => {
            await database.models.UserPromoCodes.destroy({ where: {} });
            await database.models.PromoCodes.destroy({ where: {} });
        });

        it('should return 200 and required promo code stats fields', async () => {
            const res = await app
                .get('/api/admin/stats/promo-code')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('total_promo_codes');
            expect(res.body).toHaveProperty('unique_users_claimed');
            expect(res.body).toHaveProperty('total_claims');
            expect(res.body).toHaveProperty('total_vouchers_generated');
            expect(res.body).toHaveProperty('promo_codes_at_capacity');
            expect(res.body).toHaveProperty('active_promo_codes');
            expect(typeof res.body.total_promo_codes).toBe('number');
            expect(typeof res.body.unique_users_claimed).toBe('number');
            expect(typeof res.body.total_claims).toBe('number');
            expect(typeof res.body.total_vouchers_generated).toBe('number');
            expect(typeof res.body.promo_codes_at_capacity).toBe('number');
            expect(typeof res.body.active_promo_codes).toBe('number');
        });

        it('should return stats that match created promo codes and claims', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            await database.models.PromoCodes.create({
                code: 'STATS1',
                times_to_claim: 10,
                voucher_to_generate: 2,
                percent_off: 20,
                expires_at: tomorrow,
            });
            await database.models.PromoCodes.create({
                code: 'STATS2',
                times_to_claim: 5,
                voucher_to_generate: 1,
                percent_off: 10,
                expires_at: tomorrow,
            });
            const user = await userFactory.create();
            await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });
            const loginRes = await app.post('/api/v1/auths/login/user').send({
                email: user.email,
                password: user.password,
            });
            const userToken = loginRes.body.token.access;
            await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ code: 'STATS1' });

            const res = await app
                .get('/api/admin/stats/promo-code')
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.total_promo_codes).toBe(2);
            expect(res.body.unique_users_claimed).toBe(1);
            expect(res.body.total_claims).toBe(1);
            expect(res.body.total_vouchers_generated).toBe(2);
            expect(res.body.promo_codes_at_capacity).toBe(0);
            expect(res.body.active_promo_codes).toBe(2);
        });
    });
});
