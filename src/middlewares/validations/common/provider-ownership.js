import { param } from 'express-validator';
import { ROLES } from '../../../constants/index.js';

const unauthorizedMessage = 'You are not authorized to perform this action.';

function assertProviderCanUpdate(auth, resource) {
    if (!auth) return;

    const roles = auth.roles ?? [];

    if (roles.includes(ROLES.ADMIN)) return;

    if (roles.includes(ROLES.PROVIDER)) {
        if (resource.provider_id !== auth.user_id) {
            throw new Error(unauthorizedMessage);
        }
        return;
    }

    throw new Error(unauthorizedMessage);
}

export default ({ param: field, load }) =>
    param(field)
        .customSanitizer((value) => Number(value))
        .custom(async (value, { req }) => {
            const record = await load(value, req);
            assertProviderCanUpdate(req.auth, record);
            return true;
        });
