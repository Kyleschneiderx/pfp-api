import { jest } from '@jest/globals';
import { GOOGLE_PAYMENT_PLATFORM, APPLE_PAYMENT_PLATFORM } from '../../../../constants/index.js';
import inAppPurchaseReceiptValidation from '../../../../middlewares/validations/common/in-app-purchase-receipt.js';

const runValidation = async (receipt, inAppPurchase, miscellaneousService, auth = { user_id: 1 }) => {
    const validation = inAppPurchaseReceiptValidation({ inAppPurchase, miscellaneousService });
    const req = { body: { receipt }, auth };
    const result = await validation.run(req);
    return result.errors;
};

describe('inAppPurchaseReceiptValidation', () => {
    it('rejects when receipt is missing', async () => {
        const inAppPurchase = {};
        const miscellaneousService = {};
        const errors = await runValidation(undefined, inAppPurchase, miscellaneousService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Receipt is required.');
    });

    it('rejects when receipt is empty string', async () => {
        const inAppPurchase = {};
        const miscellaneousService = {};
        const errors = await runValidation('', inAppPurchase, miscellaneousService);
        expect(errors.length).toBeGreaterThan(0);
    });

    describe('Google Play', () => {
        const googleReceipt = {
            status: 'active',
            productID: 'premium',
            'verificationData.source': GOOGLE_PAYMENT_PLATFORM,
            'verificationData.localVerificationData': JSON.stringify({
                packageName: 'com.app.test',
                productId: 'premium',
                purchaseToken: 'token',
                orderId: 'order-123',
            }),
        };

        it('passes when Google purchase is valid and no existing transaction', async () => {
            const inAppPurchase = {
                verifyGooglePurchase: jest.fn().mockResolvedValue({
                    paymentState: 1,
                    startTimeMillis: 1000,
                    expiryTimeMillis: 2000,
                    priceAmountMicros: 999000,
                    priceCurrencyCode: 'USD',
                }),
            };
            const miscellaneousService = {
                getPaymentByOrignalReference: jest.fn().mockResolvedValue(null),
            };

            const errors = await runValidation(googleReceipt, inAppPurchase, miscellaneousService);

            expect(errors).toHaveLength(0);
            expect(miscellaneousService.getPaymentByOrignalReference).toHaveBeenCalledWith('order-123');
        });

        it('passes when existing transaction belongs to same user', async () => {
            const inAppPurchase = {
                verifyGooglePurchase: jest.fn().mockResolvedValue({
                    paymentState: 1,
                    startTimeMillis: 1000,
                    expiryTimeMillis: 2000,
                    priceAmountMicros: 500000,
                    priceCurrencyCode: 'USD',
                }),
            };
            const miscellaneousService = {
                getPaymentByOrignalReference: jest.fn().mockResolvedValue({ user_id: 1 }),
            };

            const errors = await runValidation(googleReceipt, inAppPurchase, miscellaneousService, { user_id: 1 });

            expect(errors).toHaveLength(0);
        });

        it('rejects when existing transaction belongs to different user', async () => {
            const inAppPurchase = {
                verifyGooglePurchase: jest.fn().mockResolvedValue({
                    paymentState: 1,
                    startTimeMillis: 1000,
                    expiryTimeMillis: 2000,
                    priceAmountMicros: 500000,
                    priceCurrencyCode: 'USD',
                }),
            };
            const miscellaneousService = {
                getPaymentByOrignalReference: jest.fn().mockResolvedValue({ user_id: 2 }),
            };

            const errors = await runValidation(googleReceipt, inAppPurchase, miscellaneousService, { user_id: 1 });

            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].msg).toBe('Transaction already exist.');
        });

        it('rejects when payment state is invalid', async () => {
            const inAppPurchase = {
                verifyGooglePurchase: jest.fn().mockResolvedValue({
                    paymentState: 0,
                    startTimeMillis: 1000,
                    expiryTimeMillis: 2000,
                    priceAmountMicros: 500000,
                    priceCurrencyCode: 'USD',
                }),
            };
            const miscellaneousService = {
                getPaymentByOrignalReference: jest.fn().mockResolvedValue(null),
            };

            const errors = await runValidation(googleReceipt, inAppPurchase, miscellaneousService);

            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].msg).toBe('Invalid payment status');
        });

        it('rejects when Google verification fails', async () => {
            const inAppPurchase = {
                verifyGooglePurchase: jest.fn().mockRejectedValue(new Error('Token expired')),
            };
            const miscellaneousService = { getPaymentByOrignalReference: jest.fn() };

            const errors = await runValidation(googleReceipt, inAppPurchase, miscellaneousService);

            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].msg).toBe('Failed to verify purchase receipt.');
        });
    });

    describe('App Store', () => {
        const appleReceipt = {
            status: 'active',
            productID: 'premium',
            'verificationData.source': APPLE_PAYMENT_PLATFORM,
            'verificationData.localVerificationData': 'receipt-data',
        };

        it('passes when Apple purchase is valid and no existing transaction', async () => {
            const futureExpiry = Date.now() + 86400000;
            const inAppPurchase = {
                verifyApplePurchase: jest.fn().mockResolvedValue([
                    {
                        purchaseDate: 1000,
                        expiresDate: futureExpiry,
                        price: 999,
                        currency: 'USD',
                        transactionId: 'txn-123',
                        originalTransactionId: 'orig-123',
                    },
                ]),
            };
            const miscellaneousService = {
                getPaymentByOrignalReference: jest.fn().mockResolvedValue(null),
            };

            const errors = await runValidation(appleReceipt, inAppPurchase, miscellaneousService);

            expect(errors).toHaveLength(0);
        });

        it('rejects when Apple transaction is expired', async () => {
            const pastExpiry = Date.now() - 86400000;
            const inAppPurchase = {
                verifyApplePurchase: jest.fn().mockResolvedValue([
                    {
                        purchaseDate: 1000,
                        expiresDate: pastExpiry,
                        price: 999,
                        currency: 'USD',
                        transactionId: 'txn-123',
                        originalTransactionId: 'orig-123',
                    },
                ]),
            };
            const miscellaneousService = {
                getPaymentByOrignalReference: jest.fn().mockResolvedValue(null),
            };

            const errors = await runValidation(appleReceipt, inAppPurchase, miscellaneousService);

            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].msg).toBe('Transaction already expired.');
        });

        it('rejects when existing Apple transaction belongs to different user', async () => {
            const futureExpiry = Date.now() + 86400000;
            const inAppPurchase = {
                verifyApplePurchase: jest.fn().mockResolvedValue([
                    {
                        purchaseDate: 1000,
                        expiresDate: futureExpiry,
                        price: 999,
                        currency: 'USD',
                        transactionId: 'txn-123',
                        originalTransactionId: 'orig-123',
                    },
                ]),
            };
            const miscellaneousService = {
                getPaymentByOrignalReference: jest.fn().mockResolvedValue({ user_id: 2 }),
            };

            const errors = await runValidation(appleReceipt, inAppPurchase, miscellaneousService, { user_id: 1 });

            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].msg).toBe('Transaction already exist.');
        });

        it('rejects when Apple verification returns null', async () => {
            const inAppPurchase = {
                verifyApplePurchase: jest.fn().mockResolvedValue(null),
            };
            const miscellaneousService = { getPaymentByOrignalReference: jest.fn() };

            const errors = await runValidation(appleReceipt, inAppPurchase, miscellaneousService);

            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].msg).toBe('Failed to verify purchase receipt.');
        });

        it('rejects when Apple verification throws', async () => {
            const inAppPurchase = {
                verifyApplePurchase: jest.fn().mockRejectedValue(new Error('Invalid receipt')),
            };
            const miscellaneousService = { getPaymentByOrignalReference: jest.fn() };

            const errors = await runValidation(appleReceipt, inAppPurchase, miscellaneousService);

            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].msg).toBe('Failed to verify purchase receipt.');
        });
    });

    it('rejects when payment platform is invalid', async () => {
        const invalidReceipt = {
            status: 'active',
            productID: 'premium',
            'verificationData.source': 'invalid_platform',
            'verificationData.localVerificationData': '{}',
        };
        const inAppPurchase = {};
        const miscellaneousService = {};

        const errors = await runValidation(invalidReceipt, inAppPurchase, miscellaneousService);

        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Invalid payment platform.');
    });

    it('parses string localVerificationData when valid JSON', async () => {
        const receiptWithString = {
            status: 'active',
            productID: 'premium',
            'verificationData.source': GOOGLE_PAYMENT_PLATFORM,
            'verificationData.localVerificationData': '{"packageName":"com.test","productId":"p","purchaseToken":"t","orderId":"o1"}',
        };
        const inAppPurchase = {
            verifyGooglePurchase: jest.fn().mockResolvedValue({
                paymentState: 1,
                startTimeMillis: 1000,
                expiryTimeMillis: 2000,
                priceAmountMicros: 0,
                priceCurrencyCode: 'USD',
            }),
        };
        const miscellaneousService = {
            getPaymentByOrignalReference: jest.fn().mockResolvedValue(null),
        };

        const errors = await runValidation(receiptWithString, inAppPurchase, miscellaneousService);

        expect(errors).toHaveLength(0);
        expect(inAppPurchase.verifyGooglePurchase).toHaveBeenCalledWith(
            expect.objectContaining({
                packageName: 'com.test',
                productId: 'p',
                purchaseToken: 't',
            }),
        );
    });
});
