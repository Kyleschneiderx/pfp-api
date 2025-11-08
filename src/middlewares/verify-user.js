import Forbidden from '../exceptions/forbidden.js';
import { ROLES } from '../constants/index.js';

export default ({ database }) =>
    async (req, _, next) => {
        if (!(await database.models.UserRoles.count({ where: { user_id: req.auth.user_id, role_id: ROLES.USER } }))) {
            throw new Forbidden('You are not authorized to perform this action.');
        }

        return next();
    };
