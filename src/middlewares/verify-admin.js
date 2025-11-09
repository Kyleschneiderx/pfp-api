import { ROLES } from '../constants/index.js';
import Forbidden from '../exceptions/forbidden.js';

export default (roles = [ROLES.ADMIN, ROLES.PROVIDER]) =>
    async (req, _, next) => {
        if (!req.auth.roles.some((r) => roles.includes(r))) {
            throw new Forbidden('You are not authorized to perform this action.');
        }

        return next();
    };
