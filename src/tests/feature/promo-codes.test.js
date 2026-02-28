import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Promo Codes Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserPromoCodes.destroy({ where: {} });
        await database.models.PromoCodes.destroy({ where: {} });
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

    describe('POST /api/v1/promo-codes/claim', () => {
        it('should return 200 and data when claiming valid promo code', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const promoCode = await database.models.PromoCodes.create({
                code: 'SAVE20',
                times_to_claim: 10,
                voucher_to_generate: 2,
                percent_off: 20,
                expires_at: tomorrow,
            });

            const res = await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ code: 'SAVE20' });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
            expect(res.body).toHaveProperty('promo_code');
            expect(res.body.promo_code).toMatchObject({
                code: 'SAVE20',
                percent_off: 20,
                voucher_to_generate: 2,
                times_to_claim: 10,
            });
            expect(res.body.promo_code).toHaveProperty('id', promoCode.id);
            expect(res.body.promo_code).toHaveProperty('total_claimed', 1);
            expect(res.body.promo_code).toHaveProperty('expires_at');
            expect(res.body.promo_code).toHaveProperty('is_user_upgradable');

            const userPromoCount = await database.models.UserPromoCodes.count({
                where: { user_id: user.id, promo_code_id: promoCode.id },
            });
            expect(userPromoCount).toBe(2);

            await promoCode.reload();
            expect(promoCode.total_claimed).toBe(1);
        });

        it('should return 400 when code is missing', async () => {
            const res = await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', `Bearer ${userToken}`)
                .send({});

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when code does not exist', async () => {
            const res = await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ code: 'INVALID' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when user already claimed the promo code', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const promoCode = await database.models.PromoCodes.create({
                code: 'ONCEONLY',
                times_to_claim: 10,
                voucher_to_generate: 1,
                percent_off: 15,
                expires_at: tomorrow,
            });
            await database.models.UserPromoCodes.create({
                user_id: user.id,
                promo_code_id: promoCode.id,
                percent_off: 15,
                claim_batch: 1,
            });

            const res = await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ code: 'ONCEONLY' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when promo code has reached claim limit', async () => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const promoCode = await database.models.PromoCodes.create({
                code: 'MAXED',
                times_to_claim: 1,
                voucher_to_generate: 1,
                percent_off: 10,
                expires_at: tomorrow,
                total_claimed: 1,
            });

            const res = await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ code: 'MAXED' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 400 when promo code has expired', async () => {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            await database.models.PromoCodes.create({
                code: 'EXPIRED',
                times_to_claim: 10,
                voucher_to_generate: 1,
                percent_off: 10,
                expires_at: yesterday,
            });

            const res = await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ code: 'EXPIRED' });

            expect(res.statusCode).toBe(400);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 401 when no Authorization header', async () => {
            const res = await app.post('/api/v1/promo-codes/claim').send({ code: 'SAVE20' });

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app
                .post('/api/v1/promo-codes/claim')
                .set('Authorization', 'Bearer invalid-token')
                .send({ code: 'SAVE20' });

            expect(res.statusCode).toBe(401);
        });
    });
});
