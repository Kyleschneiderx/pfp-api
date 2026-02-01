import { jest } from '@jest/globals';
import Smtp from '../../../utils/smtp.js';

jest.unstable_mockModule('nodemailer', () => ({
    default: {
        createTransport: jest.fn(),
    },
}));

jest.unstable_mockModule('@aws-sdk/client-sesv2', () => ({
    SESv2Client: jest.fn(),
    SendEmailCommand: jest.fn(),
}));

describe('Smtp', () => {
    let mockLogger;
    let mockTransport;

    beforeEach(() => {
        mockLogger = { error: jest.fn(), info: jest.fn() };
        mockTransport = {
            verify: jest.fn(),
            sendMail: jest.fn(),
        };
    });

    describe('constructor', () => {
        it('initializes client as null when config is empty', () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            expect(smtp.client).toBeNull();
        });

        it('calls init when config is provided', () => {
            const config = {
                standard: {
                    host: 'smtp.example.com',
                    port: 587,
                    user: 'user',
                    password: 'pass',
                },
            };

            const smtp = new Smtp(config, { logger: mockLogger });
            expect(smtp.config).toBeDefined();
        });
    });

    describe('init', () => {
        it('configures standard SMTP transport', () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            smtp.client = null;

            const config = {
                standard: {
                    host: 'smtp.example.com',
                    port: 587,
                    secure: false,
                    user: 'testuser',
                    password: 'testpass',
                },
            };

            smtp.init(config);

            expect(smtp.config).toEqual(config);
        });

        it('configures SES transport when ses config is provided', () => {
            const smtp = new Smtp({}, { logger: mockLogger });

            const config = {
                ses: {
                    region: 'us-east-1',
                    credentials: {
                        accessKeyId: 'key',
                        secretAccessKey: 'secret',
                    },
                },
            };

            smtp.init(config);

            expect(smtp.config).toEqual(config);
        });

        it('returns this for method chaining', () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            const result = smtp.init({
                standard: {
                    host: 'smtp.example.com',
                    port: 587,
                    user: 'user',
                    password: 'pass',
                },
            });

            expect(result).toBe(smtp);
        });
    });

    describe('checkConnection', () => {
        it('returns true when connection is verified', async () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            smtp.client = mockTransport;
            mockTransport.verify.mockResolvedValue(true);

            const result = await smtp.checkConnection();

            expect(result).toBe(true);
            expect(mockTransport.verify).toHaveBeenCalled();
        });

        it('throws error when verification fails', async () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            smtp.client = mockTransport;
            mockTransport.verify.mockRejectedValue(new Error('Connection failed'));

            await expect(smtp.checkConnection()).rejects.toThrow('SMTP Response: Connection failed');
            expect(mockLogger.error).toHaveBeenCalled();
        });
    });

    describe('send', () => {
        it('sends email successfully', async () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            smtp.client = mockTransport;
            mockTransport.verify.mockResolvedValue(true);
            mockTransport.sendMail.mockResolvedValue({ messageId: 'msg-123' });

            const options = {
                from: 'sender@example.com',
                to: 'recipient@example.com',
                subject: 'Test',
                html: '<p>Hello</p>',
            };

            const result = await smtp.send(options);

            expect(result.messageId).toBe('msg-123');
            expect(mockTransport.sendMail).toHaveBeenCalledWith(options);
        });

        it('throws error when connection check fails', async () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            smtp.client = mockTransport;
            mockTransport.verify.mockResolvedValue(false);

            await expect(
                smtp.send({
                    from: 'sender@example.com',
                    to: 'recipient@example.com',
                }),
            ).rejects.toThrow('Failed to connect to SMTP server.');
        });

        it('throws error when sendMail fails', async () => {
            const smtp = new Smtp({}, { logger: mockLogger });
            smtp.client = mockTransport;
            mockTransport.verify.mockResolvedValue(true);
            mockTransport.sendMail.mockRejectedValue(new Error('Send failed'));

            await expect(
                smtp.send({
                    from: 'sender@example.com',
                    to: 'recipient@example.com',
                }),
            ).rejects.toThrow('SMTP Response: Send failed');
            expect(mockLogger.error).toHaveBeenCalled();
        });
    });
});
