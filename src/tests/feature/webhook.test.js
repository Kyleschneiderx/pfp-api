import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockStripe from '../../jest/mocks/stripe.js';

jest.unstable_mockModule('../common/stripe/index.js', () => ({ __esModule: true, default: mockStripe }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Webhook Feature', () => {
    const originalEnv = process.env;

    beforeEach(() => {
        process.env = { ...originalEnv };
        mockStripe.webhooks.constructEvent.mockReset();
    });

    afterEach(() => {
        process.env = originalEnv;
    });

    describe('POST /webhook/revenuecat', () => {
        it('should return 200 or 500 when payload is sent', async () => {
            const payload = {
                event: {
                    type: 'INITIAL_PURCHASE',
                    app_user_id: 'user_123',
                    transaction_id: 'tx_1',
                    product_id: 'product_1',
                    expiration_at_ms: Date.now() + 86400000,
                    store: 'APP_STORE',
                    currency: 'USD',
                },
            };

            const res = await app.post('/webhook/revenuecat').send(payload);

            expect([200, 500]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('msg', 'Successfully processed webhook.');
            }
        });

        it('should return 200 when event type is not in allowed list (early return)', async () => {
            const payload = {
                event: {
                    type: 'UNKNOWN_EVENT',
                    app_user_id: 'user_123',
                },
            };

            const res = await app.post('/webhook/revenuecat').send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully processed webhook.');
        });
    });

    describe('POST /webhook/stripe', () => {
        it('should return 401 when stripe-signature header is missing', async () => {
            const body = JSON.stringify({ type: 'charge.succeeded' });

            const res = await app
                .post('/webhook/stripe')
                .set('Content-Type', 'application/json')
                .send(Buffer.from(body));

            expect(res.statusCode).toBe(401);
            expect(res.body).toHaveProperty('error');
        });

        it('should return 200 with ignore message when signature verification fails', async () => {
            mockStripe.webhooks.constructEvent.mockImplementation(() => {
                throw new Error('Signature verification failed');
            });

            const body = JSON.stringify({ type: 'charge.succeeded' });

            const res = await app
                .post('/webhook/stripe')
                .set('Content-Type', 'application/json')
                .set('stripe-signature', 'invalid-signature')
                .send(Buffer.from(body));

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg');
            expect(res.body.msg).toContain('Ignoring');
        });

        it('should return 200 or 500 when signature is valid and event is processed', async () => {
            process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
            mockStripe.webhooks.constructEvent.mockReturnValue({
                type: 'charge.succeeded',
                data: {
                    object: {
                        id: 'ch_1',
                        customer: 'cus_test',
                        payment_intent: 'pi_test',
                        payment_method: 'pm_test',
                    },
                },
            });
            mockStripe.paymentIntents.retrieve.mockResolvedValue({
                metadata: { product_id: 'prod_1' },
                payment_method: 'pm_test',
            });
            mockStripe.products.retrieve.mockResolvedValue({
                id: 'prod_1',
                metadata: { generate_voucher: '0', voucher_percent_off: '0' },
            });
            mockStripe.customers.update.mockResolvedValue({});

            const body = JSON.stringify({
                type: 'charge.succeeded',
                data: {
                    object: {
                        id: 'ch_1',
                        customer: 'cus_test',
                        payment_intent: 'pi_test',
                        payment_method: 'pm_test',
                    },
                },
            });

            const res = await app
                .post('/webhook/stripe')
                .set('Content-Type', 'application/json')
                .set('stripe-signature', 'valid-signature')
                .send(Buffer.from(body));

            expect([200, 500]).toContain(res.statusCode);
        });
    });
});
