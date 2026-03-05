import Unauthorized from '../exceptions/unauthorized.js';

const verifyAuth = async ({ jwt, authorization, database, route }) => {
    if (authorization === undefined) {
        throw new Unauthorized('No authorization provided.');
    }

    const [bearer, token] = authorization.split(' ');

    if (bearer === undefined || token === undefined) {
        throw new Unauthorized('Unable to verify token.');
    }

    try {
        const verifyToken = jwt.verify(token, process.env.JWT_SECRET);

        const verifiedUser = await database.models.Users.findOne({
            distinct: true,
            subQuery: false,
            nest: true,
            attributes: { exclude: ['password', 'twofa_secret', 'encrypt_meta'] },
            where: { id: verifyToken.user.user_id },
            include: [{ association: 'roles' }, { association: 'user_profile' }],
        });

        if (!verifiedUser) {
            throw new Error('User does not exist.');
        }

        const { roles, user_profile, ...user } = verifiedUser.toJSON();

        verifyToken.user = {
            ...verifyToken.user,
            ...user,
            user_id: user.id,
            roles: roles?.map((r) => r.role_id),
            user_profile: user_profile,
            route: route || null,
        };

        return verifyToken;
    } catch (error) {
        throw new Unauthorized(`${String(error?.message).charAt(0).toUpperCase()}${String(error?.message).slice(1)}`);
    }
};

export default ({ exceptions = [], route, ...container }) =>
    async (req, res, next) => {
        if (exceptions.includes(req.originalUrl)) return next();

        const { authorization } = req.headers;

        const verifiedToken = await verifyAuth({ authorization, route, ...container });

        req.auth = verifiedToken.user;

        return next();
    };

export const verifyAuthSocket = (container) => async (socket, next) => {
    const { handshake } = socket;
    const authorization = handshake?.headers?.authorization ?? handshake?.auth?.token ?? '';
    const route = handshake?.headers?.route ?? handshake?.auth?.route ?? 'app';
    try {
        const verifiedToken = await verifyAuth({ authorization, route, ...container });

        socket.auth = verifiedToken.user;

        next();
    } catch (error) {
        next(error);
    }
};
