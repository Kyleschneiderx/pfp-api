import { jest } from '@jest/globals';

export const mockSESClient = {
    send: jest.fn(),
};

export const mockSES = {
    SESv2Client: jest.fn(() => mockSESClient),
    SendEmailCommand: jest.fn(),
    SendBulkEmailCommand: jest.fn(),
};

export default mockSESClient;
