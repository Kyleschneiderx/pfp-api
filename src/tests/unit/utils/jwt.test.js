import { jest } from '@jest/globals';

const mockSign = jest.fn();
const mockVerify = jest.fn();

jest.unstable_mockModule('jsonwebtoken', () => ({
    default: {
        sign: mockSign,
        verify: mockVerify,
    },
}));

const { default: Jwt } = await import('../../../utils/jwt.js');

describe('Jwt', () => {
    const secret = 'test-secret';
    const payload = { userId: 1 };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('generate', () => {
        it('returns token and expires using default options', () => {
            mockSign.mockReturnValue('jwt.token.here');
            const result = Jwt.generate(secret, payload);
            expect(mockSign).toHaveBeenCalledWith(
                payload,
                secret,
                expect.objectContaining({
                    issuer: '',
                    subject: '',
                    audience: '',
                    algorithm: 'RS512',
                }),
            );
            expect(result).toEqual({ token: 'jwt.token.here', expires: expect.any(Number) });
        });
        it('uses custom expiration option', () => {
            mockSign.mockReturnValue('token');
            Jwt.generate(secret, payload, { expiration: 120 });
            const call = mockSign.mock.calls[0][2];
            expect(call.expiresIn).toBe(7200);
        });
        it('omits expiresIn when expiration is 0', () => {
            mockSign.mockReturnValue('token');
            const result = Jwt.generate(secret, payload, { expiration: 0 });
            const call = mockSign.mock.calls[0][2];
            expect(call).not.toHaveProperty('expiresIn');
            expect(result.expires).toBe(null);
        });
        it('passes custom issuer, subject, audience, algorithm', () => {
            mockSign.mockReturnValue('token');
            Jwt.generate(secret, payload, {
                issuer: 'app',
                sub: 'user',
                aud: 'api',
                algorithm: 'HS256',
            });
            const call = mockSign.mock.calls[0][2];
            expect(call.issuer).toBe('app');
            expect(call.subject).toBe('user');
            expect(call.audience).toBe('api');
            expect(call.algorithm).toBe('HS256');
        });
    });

    describe('verify', () => {
        it('returns decoded payload from jwt.verify', () => {
            const decoded = { userId: 1, iat: 123 };
            mockVerify.mockReturnValue(decoded);
            const result = Jwt.verify('token', secret);
            expect(mockVerify).toHaveBeenCalledWith('token', secret);
            expect(result).toEqual(decoded);
        });
    });
});
