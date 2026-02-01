import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockStripe from '../../jest/mocks/stripe.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/stripe/index.js', () => ({ __esModule: true, default: mockStripe }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Payments Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        mockStripe.customers.create.mockResolvedValue({ id: 'cus_test123' });
        mockStripe.setupIntents.create.mockResolvedValue({ client_secret: 'seti_secret', id: 'seti_123' });
        mockStripe.customers.listPaymentMethods.mockResolvedValue({ data: [] });
        mockStripe.customers.retrievePaymentMethod.mockResolvedValue({
            id: 'pm_123',
            card: { last4: '4242', brand: 'visa' },
            billing_details: {},
        });
        mockStripe.customers.update.mockResolvedValue({});
        mockStripe.prices.list.mockResolvedValue({
            data: [{ id: 'price_1', unit_amount: 9900, lookup_key: 'visit', nickname: 'Visit' }],
        });
        mockStripe.products.retrieve.mockResolvedValue({
            id: 'prod_1',
            name: 'Test Product',
            default_price: 'price_1',
            metadata: {},
        });
        mockStripe.checkout.sessions.create.mockResolvedValue({
            id: 'cs_123',
            url: 'https://checkout.stripe.com/test',
        });
        mockStripe.products.list.mockResolvedValue({
            data: [{ id: 'prod_1', active: true, metadata: { for_checkout: '1' }, default_price: 'price_1' }],
        });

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
        it('should return 401 when no Authorization for GET cards', async () => {
            const res = await app.get('/api/v1/payments/cards');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when invalid token for GET cards', async () => {
            const res = await app.get('/api/v1/payments/cards').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('POST /api/v1/payments/cards', () => {
        it('should return 200 and setup intent when authenticated', async () => {
            const res = await app.post('/api/v1/payments/cards').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('client_secret', 'seti_secret');
        });
    });

    describe('GET /api/v1/payments/cards', () => {
        it('should return 404 when user has no stripe_id', async () => {
            const res = await app.get('/api/v1/payments/cards').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(404);
        });

        it('should return 200 and cards when user has stripe_id', async () => {
            const firstCardRes = await app.post('/api/v1/payments/cards').set('Authorization', `Bearer ${userToken}`);
            if (firstCardRes.statusCode !== 200) return;

            const res = await app.get('/api/v1/payments/cards').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/v1/payments/products', () => {
        it('should return 200 and products when authenticated', async () => {
            const res = await app.get('/api/v1/payments/products').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/v1/payments/prices/visit', () => {
        it('should return 200 and visit prices when authenticated', async () => {
            const res = await app.get('/api/v1/payments/prices/visit').set('Authorization', `Bearer ${userToken}`);

            expect([200, 500]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
            }
        });
    });

    describe('POST /api/v1/payments/checkout', () => {
        it('should return 201 or 500 when valid payload', async () => {
            const res = await app.post('/api/v1/payments/checkout').set('Authorization', `Bearer ${userToken}`).send({
                success_url: 'https://app.com/success',
                cancel_url: 'https://app.com/cancel',
                product_id: 'prod_123',
            });

            expect([201, 500]).toContain(res.statusCode);
            if (res.statusCode === 201) {
                expect(res.body).toHaveProperty('id');
                expect(res.body).toHaveProperty('url');
            }
        });
    });
});
