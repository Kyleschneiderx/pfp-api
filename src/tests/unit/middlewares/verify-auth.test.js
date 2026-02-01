import { jest } from '@jest/globals';
import Unauthorized from '../../../exceptions/unauthorized.js';
import verifyAuthMiddleware, { verifyAuthSocket } from '../../../middlewares/verify-auth.js';

describe('verifyAuth', () => {
    const next = jest.fn();
    let jwt;
    let database;

    beforeEach(() => {
        jest.clearAllMocks();
        jwt = { verify: jest.fn() };
        database = {
            models: {
                Users: {
                    findOne: jest.fn(),
                },
            },
        };
    });

    it('calls next when url is in exceptions', async () => {
        const middleware = verifyAuthMiddleware({
            jwt,
            database,
            exceptions: ['/api/public'],
        });
        const req = { originalUrl: '/api/public', headers: {} };
        await middleware(req, {}, next);
        expect(next).toHaveBeenCalled();
        expect(jwt.verify).not.toHaveBeenCalled();
    });

    it('throws Unauthorized when authorization header is undefined', async () => {
        const middleware = verifyAuthMiddleware({ jwt, database });
        const req = { originalUrl: '/api/private', headers: {} };
        await expect(middleware(req, {}, next)).rejects.toThrow(Unauthorized);
        await expect(middleware(req, {}, next)).rejects.toThrow('No authorization provided.');
        expect(next).not.toHaveBeenCalled();
    });

    it('throws Unauthorized when bearer or token is missing', async () => {
        const middleware = verifyAuthMiddleware({ jwt, database });
        const req = { originalUrl: '/api/private', headers: { authorization: 'Invalid' } };
        await expect(middleware(req, {}, next)).rejects.toThrow(Unauthorized);
        await expect(middleware(req, {}, next)).rejects.toThrow('Unable to verify token.');
        expect(next).not.toHaveBeenCalled();
    });

    it('sets req.auth and calls next when token is valid and user exists', async () => {
        const middleware = verifyAuthMiddleware({ jwt, database });
        const user = { id: 1, email: 'u@t.com', toJSON: () => ({ id: 1, email: 'u@t.com' }) };
        jwt.verify.mockReturnValue({ user: { user_id: 1 } });
        database.models.Users.findOne.mockResolvedValue({
            ...user,
            toJSON: () => ({ id: 1, email: 'u@t.com', roles: [{ role_id: 2 }] }),
        });
        const req = { originalUrl: '/api/private', headers: { authorization: 'Bearer secret' } };
        await middleware(req, {}, next);
        expect(jwt.verify).toHaveBeenCalledWith('secret', process.env.JWT_SECRET);
        expect(database.models.Users.findOne).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 1 },
                attributes: { exclude: ['password'] },
            }),
        );
        expect(req.auth).toBeDefined();
        expect(req.auth.user_id).toBe(1);
        expect(req.auth.roles).toEqual([2]);
        expect(next).toHaveBeenCalled();
    });

    it('throws Unauthorized when user does not exist', async () => {
        const middleware = verifyAuthMiddleware({ jwt, database });
        jwt.verify.mockReturnValue({ user: { user_id: 999 } });
        database.models.Users.findOne.mockResolvedValue(null);
        const req = { originalUrl: '/api/private', headers: { authorization: 'Bearer secret' } };
        await expect(middleware(req, {}, next)).rejects.toThrow(Unauthorized);
        expect(next).not.toHaveBeenCalled();
    });

    it('throws Unauthorized when jwt.verify throws', async () => {
        const middleware = verifyAuthMiddleware({ jwt, database });
        jwt.verify.mockImplementation(() => {
            throw new Error('invalid signature');
        });
        const req = { originalUrl: '/api/private', headers: { authorization: 'Bearer bad' } };
        await expect(middleware(req, {}, next)).rejects.toThrow(Unauthorized);
        expect(next).not.toHaveBeenCalled();
    });
});

describe('verifyAuthSocket', () => {
    const next = jest.fn();
    let jwt;
    let database;

    beforeEach(() => {
        jest.clearAllMocks();
        jwt = { verify: jest.fn() };
        database = {
            models: {
                Users: {
                    findOne: jest.fn(),
                },
            },
        };
    });

    it('sets socket.auth and calls next when token valid', async () => {
        const middleware = verifyAuthSocket({ jwt, database });
        const socket = {
            handshake: {
                headers: { authorization: 'Bearer secret' },
                auth: {},
            },
        };
        jwt.verify.mockReturnValue({ user: { user_id: 1 } });
        database.models.Users.findOne.mockResolvedValue({
            id: 1,
            toJSON: () => ({ id: 1, roles: [{ role_id: 2 }] }),
        });

        await middleware(socket, next);

        expect(socket.auth).toBeDefined();
        expect(socket.auth.user_id).toBe(1);
        expect(next).toHaveBeenCalledWith();
    });

    it('uses handshake.auth.token when headers authorization missing', async () => {
        const middleware = verifyAuthSocket({ jwt, database });
        const socket = {
            handshake: {
                headers: {},
                auth: { token: 'Bearer tok' },
            },
        };
        jwt.verify.mockReturnValue({ user: { user_id: 1 } });
        database.models.Users.findOne.mockResolvedValue({
            id: 1,
            toJSON: () => ({ id: 1, roles: [] }),
        });

        await middleware(socket, next);

        expect(jwt.verify).toHaveBeenCalledWith('tok', process.env.JWT_SECRET);
    });

    it('calls next with error when verification fails', async () => {
        const middleware = verifyAuthSocket({ jwt, database });
        const socket = { handshake: { headers: { authorization: 'Bearer bad' }, auth: {} } };
        jwt.verify.mockImplementation(() => {
            throw new Error('invalid');
        });

        await middleware(socket, next);

        expect(next).toHaveBeenCalledWith(expect.any(Unauthorized));
    });
});
