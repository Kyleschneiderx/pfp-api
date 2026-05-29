import { jest } from '@jest/globals';

export const mockStripe = {
    customers: {
        create: jest.fn(),
        retrieve: jest.fn(),
        update: jest.fn(),
        del: jest.fn(),
        list: jest.fn(),
        listPaymentMethods: jest.fn(),
        retrievePaymentMethod: jest.fn(),
    },
    setupIntents: {
        create: jest.fn(),
    },
    checkout: {
        sessions: {
            create: jest.fn(),
        },
    },
    products: {
        retrieve: jest.fn(),
        list: jest.fn(),
    },
    prices: {
        retrieve: jest.fn(),
        list: jest.fn(),
    },
    subscriptions: {
        create: jest.fn(),
        retrieve: jest.fn(),
        update: jest.fn(),
        cancel: jest.fn(),
        list: jest.fn(),
    },
    paymentIntents: {
        create: jest.fn(),
        retrieve: jest.fn(),
        update: jest.fn(),
        confirm: jest.fn(),
    },
    charges: {
        create: jest.fn(),
        retrieve: jest.fn(),
        list: jest.fn(),
    },
    accounts: {
        create: jest.fn(),
        retrieve: jest.fn(),
        createLoginLink: jest.fn(),
    },
    accountLinks: {
        create: jest.fn(),
    },
    transfers: {
        create: jest.fn(),
        createReversal: jest.fn(),
    },
    refunds: {
        create: jest.fn(),
    },
    webhooks: {
        constructEvent: jest.fn(),
    },
};

export default mockStripe;
