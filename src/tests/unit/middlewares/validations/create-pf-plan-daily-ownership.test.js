import { jest } from '@jest/globals';
import { ROLES } from '../../../../constants/index.js';

const createPfPlanDailyValidation = (await import('../../../../middlewares/validations/pf-plans/create-pf-plan-daily.js')).default;

describe('createPfPlanDailyValidation provider ownership', () => {
    let database;
    let mockReq;
    let ownershipValidator;

    beforeEach(() => {
        jest.clearAllMocks();
        database = {
            models: {
                PfPlans: { findByPk: jest.fn() },
            },
        };
        mockReq = {
            params: { pfPlan: '1' },
            auth: { roles: [ROLES.PROVIDER], user_id: 42 },
        };
        const validators = createPfPlanDailyValidation({
            exerciseService: {},
            educationService: {},
            pfPlanService: {},
            database,
        });
        ownershipValidator = validators[0];
    });

    it('passes for admin', async () => {
        database.models.PfPlans.findByPk.mockResolvedValue({ id: 1, provider_id: 99 });
        mockReq.auth = { roles: [ROLES.ADMIN], user_id: 1 };

        const result = await ownershipValidator.run(mockReq);

        expect(result.errors).toHaveLength(0);
        expect(database.models.PfPlans.findByPk).toHaveBeenCalledWith(1, { paranoid: false });
    });

    it('passes when provider owns the pf plan', async () => {
        database.models.PfPlans.findByPk.mockResolvedValue({ id: 1, provider_id: 42 });

        const result = await ownershipValidator.run(mockReq);

        expect(result.errors).toHaveLength(0);
    });

    it('fails when provider does not own the pf plan', async () => {
        database.models.PfPlans.findByPk.mockResolvedValue({ id: 1, provider_id: 99 });

        const result = await ownershipValidator.run(mockReq);

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].msg).toBe('You are not authorized to perform this action.');
    });
});
