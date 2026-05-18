import { param } from 'express-validator';
import { ROLES } from '../../../constants/index.js';
import * as exceptions from '../../../exceptions/index.js';

const unauthorizedMessage = 'You are not authorized to perform this action.';

export default ({ database }) =>
    param('pfPlan')
        .customSanitizer((value) => Number(value))
        .custom(async (value, { req }) => {
            const pfPlan = await database.models.PfPlans.findByPk(value, { paranoid: false });
            if (!pfPlan) throw new exceptions.NotFound('No record found');

            const auth = req.auth;
            if (!auth) return true;

            const roles = auth.roles ?? [];
            if (roles.includes(ROLES.ADMIN)) return true;

            if (roles.includes(ROLES.PROVIDER)) {
                if (pfPlan.user_id != null) return true;
                throw new Error(unauthorizedMessage);
            }

            throw new Error(unauthorizedMessage);
        });
