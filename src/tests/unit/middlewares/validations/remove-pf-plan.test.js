import { jest } from '@jest/globals';
import { ROLES } from '../../../../constants/index.js';

const removePfPlanValidation = (await import('../../../../middlewares/validations/pf-plans/remove-pf-plan.js')).default;

describe('removePfPlanValidation', () => {
    let database;
    let mockReq;

    beforeEach(() => {
        database = {
            models: {
                PfPlans: { findByPk: jest.fn() },
            },
        };
        mockReq = {
            params: { pfPlan: '1' },
            auth: { roles: [ROLES.PROVIDER], user_id: 42 },
        };
    });

    it('passes when pf plan has user_id', async () => {
        database.models.PfPlans.findByPk.mockResolvedValue({ id: 1, provider_id: null, user_id: 99 });

        const validator = removePfPlanValidation({ database });
        const result = await validator.run(mockReq);

        expect(result.errors).toHaveLength(0);
    });

    it('fails when pf plan has no user_id', async () => {
        database.models.PfPlans.findByPk.mockResolvedValue({ id: 1, provider_id: 42, user_id: null });

        const validator = removePfPlanValidation({ database });
        const result = await validator.run(mockReq);

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].msg).toBe('You are not authorized to perform this action.');
    });
});
