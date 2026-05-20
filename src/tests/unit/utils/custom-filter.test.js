import { Op } from 'sequelize';
import { jest } from '@jest/globals';
import { ROLES } from '../../../constants/index.js';

const { default: CustomFilter } = await import('../../../utils/custom-filter.js');

describe('CustomFilter.providerScope', () => {
    it('returns no filter for admin', () => {
        expect(CustomFilter.providerScope({ roles: [ROLES.ADMIN], user_id: 1 })).toEqual({});
    });

    it('returns public and own content for provider', () => {
        expect(CustomFilter.providerScope({ roles: [ROLES.PROVIDER], user_id: 42 })).toEqual({
            [Op.or]: [{ provider_id: null }, { provider_id: 42 }],
        });
    });

    it('returns public and assigned provider content for user role', () => {
        expect(CustomFilter.providerScope({ roles: [ROLES.USER], user_id: 1, provider_id: 99 })).toEqual({
            [Op.or]: [{ provider_id: null }, { provider_id: 99 }],
        });
    });

    it('returns no filter when auth is missing', () => {
        expect(CustomFilter.providerScope()).toEqual({});
    });
});
