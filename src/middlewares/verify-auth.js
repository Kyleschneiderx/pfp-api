import Unauthorized from '../exceptions/unauthorized.js';

const verifyAuth = async ({ jwt, authorization, database }) => {
    if (authorization === undefined) {
        throw new Unauthorized('No authorization provided.');
    }

    const [bearer, token] = authorization.split(' ');

    if (bearer === undefined || token === undefined) {
        throw new Unauthorized('Unable to verify token.');
    }

    try {
        const verifyToken = jwt.verify(token, process.env.JWT_SECRET);

        const [user, roles] = await Promise.all([
            database.models.Users.findOne({ where: { id: verifyToken.user.user_id } }),
            database.models.UserRoles.findAll({ where: { user_id: verifyToken.user.user_id } }),
        ]);

        if (!user) {
            throw new Error('User does not exist.');
        }

        verifyToken.user.roles = roles?.map((r) => r.role_id);
        verifyToken.user.type_id = user.type_id;

        return verifyToken;
    } catch (error) {
        throw new Unauthorized(`${String(error?.message).charAt(0).toUpperCase()}${String(error?.message).slice(1)}`);
    }
};

export default ({ jwt, exceptions = [], database }) =>
    async (req, res, next) => {
        if (exceptions.includes(req.originalUrl)) return next();

        const { authorization } = req.headers;

        const verifiedToken = await verifyAuth({ jwt, authorization, database });

        req.auth = verifiedToken.user;

        return next();
    };

export const verifyAuthSocket =
    ({ jwt, database }) =>
    async (socket, next) => {
        const { handshake } = socket;
        const authorization = handshake?.headers?.authorization ?? handshake?.auth?.token ?? '';
        try {
            const verifiedToken = await verifyAuth({ jwt, authorization, database });

            socket.auth = verifiedToken.user;

            next();
        } catch (error) {
            next(error);
        }
    };
