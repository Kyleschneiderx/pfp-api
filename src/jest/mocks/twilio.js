import { jest } from '@jest/globals';

export const mockTwilio = {
    messages: {
        create: jest.fn(),
    },
    calls: {
        create: jest.fn(),
    },
    video: {
        rooms: {
            create: jest.fn(),
            get: jest.fn(),
            update: jest.fn(),
        },
    },
};

export default mockTwilio;
