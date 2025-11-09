import Forbidden from '../exceptions/forbidden.js';
import { PREMIUM_USER_TYPE_ID, ROLES } from '../constants/index.js';

export default () => async (req, res, next) => {
    if (req.auth.roles.includes(ROLES.USER)) {
        if (req.auth.type_id !== PREMIUM_USER_TYPE_ID) {
            throw new Forbidden('You cannot access this content.');
        }
    }

    return next();
};
