import { Op } from 'sequelize';
import { ROLES } from '../constants/index.js';

/**
 * Reusable Sequelize `where` fragments for cross-cutting access rules.
 *
 * Inject via the service container as `customFilter` and call its static methods
 * inline (e.g. `this.customFilter.providerScope(filter.auth)`).
 */
export default class CustomFilter {
    /**
     * Scope content visibility by the authenticated user's role (auth only — not from request query).
     *
     * - ADMIN: no filter (sees everything)
     * - PROVIDER: public + own content (`provider_id` null OR `provider_id = auth.user_id`)
     * - Other roles (USER): public + their assigned provider's content
     *   (`provider_id IN (NULL, auth.provider_id)`)
     * - Missing auth: no filter (internal callers / jobs)
     *
     * @param {object=} auth Authenticated user payload from `req.auth`
     * @returns {object} A where fragment to spread into a Sequelize query
     */
    static providerScope(auth) {
        if (!auth) return {};

        const roles = auth.roles ?? [];

        if (roles.includes(ROLES.ADMIN)) return {};

        if (roles.includes(ROLES.PROVIDER)) {
            return {
                [Op.or]: [{ provider_id: null }, { provider_id: auth.user_id }],
            };
        }

        return {
            [Op.or]: [{ provider_id: null }, { provider_id: auth.provider_id ?? null }],
        };
    }
}
