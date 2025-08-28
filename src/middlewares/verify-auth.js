import Unauthorized from '../exceptions/unauthorized.js';

const verifyAuth = async ({ jwt, authorization, userService }) => {
    if (authorization === undefined) {
        throw new Unauthorized('No authorization provided.');
    }

    const [bearer, token] = authorization.split(' ');

    if (bearer === undefined || token === undefined) {
        throw new Unauthorized('Unable to verify token.');
    }

    try {
        const verifyToken = jwt.verify(token, process.env.JWT_SECRET);

        if (!(await userService.getUser({ userId: verifyToken.user_id }))) {
            throw new Error('User does not exist.');
        }

        return verifyToken;
    } catch (error) {
        throw new Unauthorized(`${String(error?.message).charAt(0).toUpperCase()}${String(error?.message).slice(1)}`);
    }
};

export default ({ jwt, exceptions = [], userService }) =>
    async (req, res, next) => {
        if (exceptions.includes(req.originalUrl)) return next();

        const { authorization } = req.headers;

        const verifiedToken = await verifyAuth({ jwt, authorization, userService });

        req.auth = verifiedToken.user;

        return next();
    };

export const verifyAuthSocket =
    ({ jwt, userService }) =>
    async (socket, next) => {
        const { handshake } = socket;
        const authorization = handshake?.headers?.authorization ?? handshake?.auth?.token ?? '';
        try {
            const verifiedToken = await verifyAuth({ jwt, authorization, userService });

            socket.auth = verifiedToken.user;

            next();
        } catch (error) {
            next(error);
        }
    };
