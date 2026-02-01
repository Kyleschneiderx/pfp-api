import { jest } from '@jest/globals';
import InAppPurchase from '../../../utils/in-app-purchase.js';

describe('InAppPurchase', () => {
    let inAppPurchase;
    let mockLogger;
    let mockAppleAppStoreClient;
    let mockAppleAppStoreServerLib;
    let mockGoogleAuthClient;
    let mockGoogleApis;

    beforeEach(() => {
        mockLogger = { error: jest.fn(), info: jest.fn() };

        mockAppleAppStoreClient = {
            signingKey: 'test-key',
            keyId: 'key-id',
            issuerId: 'issuer-id',
            bundleId: 'com.app.test',
            urlBase: 'https://api.storekit.itunes.apple.com',
            getTransactionHistory: jest.fn(),
        };

        mockAppleAppStoreServerLib = {
            AppStoreServerAPIClient: jest.fn().mockImplementation(() => ({
                ...mockAppleAppStoreClient,
                urlBase: 'https://api.storekit-sandbox.itunes.apple.com',
            })),
            ReceiptUtility: jest.fn().mockImplementation(() => ({
                extractTransactionIdFromAppReceipt: jest.fn(),
            })),
            Environment: {
                SANDBOX: 'sandbox',
                PRODUCTION: 'production',
            },
            Order: {
                DESCENDING: 'DESCENDING',
            },
            ProductType: {
                AUTO_RENEWABLE: 'AUTO_RENEWABLE',
            },
        };

        mockGoogleAuthClient = {};
        mockGoogleApis = {
            google: {
                options: jest.fn(),
                androidpublisher: jest.fn().mockReturnValue({
                    purchases: {
                        subscriptions: {
                            get: jest.fn(),
                            acknowledge: jest.fn(),
                        },
                    },
                }),
            },
        };

        inAppPurchase = new InAppPurchase({
            logger: mockLogger,
            apple: {
                appleAppStoreClient: mockAppleAppStoreClient,
                appleAppStoreServerLib: mockAppleAppStoreServerLib,
            },
            google: {
                googleAuthClient: mockGoogleAuthClient,
                googleApis: mockGoogleApis,
            },
        });
    });

    describe('verifyApplePurchase', () => {
        it('throws error when apple libraries are not configured', async () => {
            const iapWithoutApple = new InAppPurchase({
                logger: mockLogger,
                apple: {},
                google: {},
            });

            await expect(iapWithoutApple.verifyApplePurchase('receipt')).rejects.toThrow(
                'Apple app store server lib and app store client is required.',
            );
        });

        it('returns null when transaction ID cannot be extracted', async () => {
            const mockReceiptUtility = {
                extractTransactionIdFromAppReceipt: jest.fn().mockReturnValue(null),
            };
            mockAppleAppStoreServerLib.ReceiptUtility.mockImplementation(() => mockReceiptUtility);

            const result = await inAppPurchase.verifyApplePurchase('invalid-receipt');

            expect(result).toBeNull();
        });

        it('returns transactions when verification succeeds', async () => {
            const mockReceiptUtility = {
                extractTransactionIdFromAppReceipt: jest.fn().mockReturnValue('txn-123'),
            };
            mockAppleAppStoreServerLib.ReceiptUtility.mockImplementation(() => mockReceiptUtility);

            const signedTransaction = Buffer.from(JSON.stringify({ transactionId: 'txn-123' })).toString('base64');
            mockAppleAppStoreClient.getTransactionHistory.mockResolvedValue({
                signedTransactions: [`header.${signedTransaction}.signature`],
                hasMore: false,
            });

            const result = await inAppPurchase.verifyApplePurchase('valid-receipt');

            expect(result).toHaveLength(1);
            expect(result[0].transactionId).toBe('txn-123');
        });

        it('falls back to sandbox environment on production error', async () => {
            const mockReceiptUtility = {
                extractTransactionIdFromAppReceipt: jest.fn().mockReturnValue('txn-123'),
            };
            mockAppleAppStoreServerLib.ReceiptUtility.mockImplementation(() => mockReceiptUtility);

            mockAppleAppStoreClient.getTransactionHistory.mockRejectedValueOnce(new Error('Production error'));

            const sandboxClient = {
                ...mockAppleAppStoreClient,
                urlBase: 'https://api.storekit-sandbox.itunes.apple.com',
                getTransactionHistory: jest.fn().mockResolvedValue({
                    signedTransactions: [],
                    hasMore: false,
                }),
            };
            mockAppleAppStoreServerLib.AppStoreServerAPIClient.mockReturnValue(sandboxClient);

            const result = await inAppPurchase.verifyApplePurchase('sandbox-receipt');

            expect(mockAppleAppStoreServerLib.AppStoreServerAPIClient).toHaveBeenCalledWith(
                mockAppleAppStoreClient.signingKey,
                mockAppleAppStoreClient.keyId,
                mockAppleAppStoreClient.issuerId,
                mockAppleAppStoreClient.bundleId,
                'sandbox',
            );
            expect(result).toEqual([]);
        });

        it('throws error when both production and sandbox verification fail', async () => {
            const mockReceiptUtility = {
                extractTransactionIdFromAppReceipt: jest.fn().mockReturnValue('txn-123'),
            };
            mockAppleAppStoreServerLib.ReceiptUtility.mockImplementation(() => mockReceiptUtility);

            mockAppleAppStoreClient.getTransactionHistory.mockRejectedValue(new Error('Production error'));

            const sandboxClient = {
                ...mockAppleAppStoreClient,
                urlBase: 'https://api.storekit-sandbox.itunes.apple.com',
                getTransactionHistory: jest.fn().mockRejectedValue(new Error('Sandbox error')),
            };
            mockAppleAppStoreServerLib.AppStoreServerAPIClient.mockReturnValue(sandboxClient);

            await expect(inAppPurchase.verifyApplePurchase('bad-receipt')).rejects.toThrow(
                'Failed to verify apple purchase.',
            );
        });

        it('throws error directly when already in sandbox and verification fails', async () => {
            mockAppleAppStoreClient.urlBase = 'https://api.storekit-sandbox.itunes.apple.com';
            const mockReceiptUtility = {
                extractTransactionIdFromAppReceipt: jest.fn().mockReturnValue('txn-123'),
            };
            mockAppleAppStoreServerLib.ReceiptUtility.mockImplementation(() => mockReceiptUtility);
            mockAppleAppStoreClient.getTransactionHistory.mockRejectedValue(new Error('Sandbox error'));

            await expect(inAppPurchase.verifyApplePurchase('bad-receipt')).rejects.toThrow(
                'Failed to verify apple purchase.',
            );
        });
    });

    describe('fallbackVerifyApplePurchaseSandbox', () => {
        it('creates sandbox client and restores original after verification', async () => {
            const originalClient = inAppPurchase.appleAppStoreClient;
            const mockReceiptUtility = {
                extractTransactionIdFromAppReceipt: jest.fn().mockReturnValue('txn-123'),
            };
            mockAppleAppStoreServerLib.ReceiptUtility.mockImplementation(() => mockReceiptUtility);

            const sandboxClient = {
                ...mockAppleAppStoreClient,
                urlBase: 'https://api.storekit-sandbox.itunes.apple.com',
                getTransactionHistory: jest.fn().mockResolvedValue({
                    signedTransactions: [],
                    hasMore: false,
                }),
            };
            mockAppleAppStoreServerLib.AppStoreServerAPIClient.mockReturnValue(sandboxClient);

            await inAppPurchase.fallbackVerifyApplePurchaseSandbox('receipt');

            expect(inAppPurchase.appleAppStoreClient).toBe(originalClient);
        });

        it('restores original client even when verification fails', async () => {
            const originalClient = inAppPurchase.appleAppStoreClient;
            const mockReceiptUtility = {
                extractTransactionIdFromAppReceipt: jest.fn().mockReturnValue('txn-123'),
            };
            mockAppleAppStoreServerLib.ReceiptUtility.mockImplementation(() => mockReceiptUtility);

            const sandboxClient = {
                ...mockAppleAppStoreClient,
                urlBase: 'https://api.storekit-sandbox.itunes.apple.com',
                getTransactionHistory: jest.fn().mockRejectedValue(new Error('Failed')),
            };
            mockAppleAppStoreServerLib.AppStoreServerAPIClient.mockReturnValue(sandboxClient);

            await expect(inAppPurchase.fallbackVerifyApplePurchaseSandbox('receipt')).rejects.toThrow();

            expect(inAppPurchase.appleAppStoreClient).toBe(originalClient);
        });
    });

    describe('_processsApplePurchaseSignedTransaction', () => {
        it('processes signed transactions from response', async () => {
            const signedTransaction = Buffer.from(JSON.stringify({ transactionId: 'txn-123' })).toString('base64');
            mockAppleAppStoreClient.getTransactionHistory.mockResolvedValue({
                signedTransactions: [`header.${signedTransaction}.signature`],
                hasMore: false,
            });

            const result = await inAppPurchase._processsApplePurchaseSignedTransaction('txn-123', null);

            expect(result).toHaveLength(1);
            expect(result[0].transactionId).toBe('txn-123');
        });

        it('handles transactions that fail to parse', async () => {
            mockAppleAppStoreClient.getTransactionHistory.mockResolvedValue({
                signedTransactions: ['invalid-jwt'],
                hasMore: false,
            });

            const result = await inAppPurchase._processsApplePurchaseSignedTransaction('txn-123', null);

            expect(result).toHaveLength(1);
            expect(result[0]).toBe('invalid-jwt');
        });

        it('uses revision token when response has one', async () => {
            const signedTransaction = Buffer.from(JSON.stringify({ transactionId: 'txn-123' })).toString('base64');
            mockAppleAppStoreClient.getTransactionHistory.mockResolvedValue({
                signedTransactions: [`header.${signedTransaction}.signature`],
                hasMore: false,
                revision: 'rev-456',
            });

            await inAppPurchase._processsApplePurchaseSignedTransaction('txn-123', { revision: 'rev-123' });

            expect(mockAppleAppStoreClient.getTransactionHistory).toHaveBeenCalledWith('txn-123', 'rev-123', {
                sort: 'DESCENDING',
                revoked: false,
                productTypes: ['AUTO_RENEWABLE'],
            });
        });
    });

    describe('verifyGooglePurchase', () => {
        it('throws error when google libraries are not configured', async () => {
            const iapWithoutGoogle = new InAppPurchase({
                logger: mockLogger,
                apple: {},
                google: {},
            });

            await expect(
                iapWithoutGoogle.verifyGooglePurchase({
                    packageName: 'com.app.test',
                    productId: 'premium',
                    purchaseToken: 'token',
                }),
            ).rejects.toThrow('Google apis module and google auth client is required.');
        });

        it('verifies Google purchase successfully', async () => {
            const mockPurchaseData = {
                paymentState: 1,
                expiryTimeMillis: Date.now() + 86400000,
            };
            mockGoogleApis.google.androidpublisher().purchases.subscriptions.get.mockResolvedValue({
                data: mockPurchaseData,
            });

            const result = await inAppPurchase.verifyGooglePurchase({
                packageName: 'com.app.test',
                productId: 'premium',
                purchaseToken: 'valid-token',
            });

            expect(result).toEqual(mockPurchaseData);
            expect(mockGoogleApis.google.options).toHaveBeenCalledWith({ auth: mockGoogleAuthClient });
        });

        it('throws error when Google verification fails', async () => {
            mockGoogleApis.google.androidpublisher().purchases.subscriptions.get.mockRejectedValue({
                message: 'Invalid token',
                response: { data: { error: 'Token expired' } },
            });

            await expect(
                inAppPurchase.verifyGooglePurchase({
                    packageName: 'com.app.test',
                    productId: 'premium',
                    purchaseToken: 'invalid-token',
                }),
            ).rejects.toThrow('Failed to verify google purchase.');

            expect(mockLogger.error).toHaveBeenCalled();
        });
    });

    describe('acknowledgeGooglePurchase', () => {
        it('throws error when google libraries are not configured', async () => {
            const iapWithoutGoogle = new InAppPurchase({
                logger: mockLogger,
                apple: {},
                google: {},
            });

            await expect(
                iapWithoutGoogle.acknowledgeGooglePurchase({
                    packageName: 'com.app.test',
                    productId: 'premium',
                    purchaseToken: 'token',
                }),
            ).rejects.toThrow('Google apis module and google auth client is required.');
        });

        it('acknowledges Google purchase successfully', async () => {
            mockGoogleApis.google.androidpublisher().purchases.subscriptions.acknowledge.mockResolvedValue({
                data: {},
            });

            const result = await inAppPurchase.acknowledgeGooglePurchase({
                packageName: 'com.app.test',
                productId: 'premium',
                purchaseToken: 'valid-token',
            });

            expect(result).toEqual({});
            expect(mockGoogleApis.google.options).toHaveBeenCalledWith({ auth: mockGoogleAuthClient });
        });

        it('throws error when Google acknowledgement fails', async () => {
            mockGoogleApis.google.androidpublisher().purchases.subscriptions.acknowledge.mockRejectedValue(
                new Error('Acknowledge failed'),
            );

            await expect(
                inAppPurchase.acknowledgeGooglePurchase({
                    packageName: 'com.app.test',
                    productId: 'premium',
                    purchaseToken: 'invalid-token',
                }),
            ).rejects.toThrow('Failed to acknowledge google purchase.');

            expect(mockLogger.error).toHaveBeenCalled();
        });
    });
});
