import { jest } from '@jest/globals';

export const mockTransporter = {
    verify: jest.fn().mockResolvedValue(true),
    sendMail: jest.fn().mockResolvedValue({ messageId: 'mock-message-id', accepted: [], rejected: [] }),
};

export const mockNodemailer = {
    createTransport: jest.fn(() => mockTransporter),
    createTestAccount: jest.fn(),
    getTestMessageUrl: jest.fn(),
};

export default mockNodemailer;
