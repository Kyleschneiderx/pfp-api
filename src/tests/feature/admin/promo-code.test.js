import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockStripe from '../../../jest/mocks/stripe.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/stripe/index.js', () => ({ __esModule: true, default: mockStripe }));

const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Promo Code Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.PromoCodes.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/promo-codes', () => {
        it('should create promo code', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const payload = {
                code: 'TESTCODE',
                times_to_claim: 10,
                voucher_to_generate: 1,
                percent_off: 10,
                expires_at: tomorrow.toISOString().split('T')[0],
            };

            const res = await app.post('/api/admin/promo-codes').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('code', payload.code);
        });
    });

    describe('GET /api/admin/promo-codes', () => {
        it('should get list of promo codes', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            await app
                .post('/api/admin/promo-codes')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    code: 'LISTCODE',
                    times_to_claim: 10,
                    voucher_to_generate: 1,
                    percent_off: 10,
                    expires_at: tomorrow.toISOString().split('T')[0],
                });

            const res = await app.get('/api/admin/promo-codes').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/admin/promo-codes/:promoCode', () => {
        it('should get promo code by id', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const createRes = await app
                .post('/api/admin/promo-codes')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    code: 'GETCODE',
                    times_to_claim: 10,
                    voucher_to_generate: 1,
                    percent_off: 10,
                    expires_at: tomorrow.toISOString().split('T')[0],
                });
            const promoCodeId = createRes.body.id;

            const res = await app.get(`/api/admin/promo-codes/${promoCodeId}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', promoCodeId);
        });
    });

    describe('PUT /api/admin/promo-codes/:promoCode', () => {
        it('should update promo code', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const createRes = await app
                .post('/api/admin/promo-codes')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    code: 'UPDCODE',
                    times_to_claim: 10,
                    voucher_to_generate: 1,
                    percent_off: 10,
                    expires_at: tomorrow.toISOString().split('T')[0],
                });
            const promoCodeId = createRes.body.id;

            const res = await app.put(`/api/admin/promo-codes/${promoCodeId}`).set('Authorization', `Bearer ${adminToken}`).send({
                percent_off: 20,
            });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', promoCodeId);
        });
    });

    describe('DELETE /api/admin/promo-codes/:promoCode', () => {
        it('should remove promo code', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const createRes = await app
                .post('/api/admin/promo-codes')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    code: 'DELCODE',
                    times_to_claim: 10,
                    voucher_to_generate: 1,
                    percent_off: 10,
                    expires_at: tomorrow.toISOString().split('T')[0],
                });
            const promoCodeId = createRes.body.id;

            const res = await app.delete(`/api/admin/promo-codes/${promoCodeId}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed promo code.');
        });
    });
});
