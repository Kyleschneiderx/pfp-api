import Forbidden from '../exceptions/forbidden.js';
import { ROLES } from '../constants/index.js';

export default () => async (req, _, next) => {
    if (!req.auth.roles.includes(ROLES.USER)) {
        throw new Forbidden('You are not authorized to perform this action.');
    }

    return next();
};
