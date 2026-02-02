import { jest } from '@jest/globals';
import pfPlanIdValidation from '../../../../middlewares/validations/common/pf-plan-id.js';
import { ADMIN_ACCOUNT_TYPE_ID } from '../../../../constants/index.js';

const runParamValidation = async (params, pfPlanService, options = {}) => {
    const validation = pfPlanIdValidation({ pfPlanService, ...options });
    const req = { params: { ...params }, auth: { account_type_id: ADMIN_ACCOUNT_TYPE_ID } };
    const result = await validation.run(req);
    return result.errors;
};

describe('pfPlanIdValidation', () => {
    it('passes when admin and plan exists', async () => {
        const pfPlanService = { isPfPlanExistById: jest.fn().mockResolvedValue(true) };
        const errors = await runParamValidation({ id: 1 }, pfPlanService);
        expect(errors).toHaveLength(0);
        expect(pfPlanService.isPfPlanExistById).toHaveBeenCalledWith(1);
    });
    it('rejects when plan does not exist', async () => {
        const pfPlanService = { isPfPlanExistById: jest.fn().mockResolvedValue(false) };
        const errors = await runParamValidation({ id: 999 }, pfPlanService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('PF Plan does not exist.');
    });
    it('passes when optional and id is absent', async () => {
        const pfPlanService = { isPfPlanExistById: jest.fn() };
        const validation = pfPlanIdValidation({ pfPlanService, isRequired: false });
        const req = { params: {}, auth: { account_type_id: ADMIN_ACCOUNT_TYPE_ID } };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
    });
    it('uses with_archive when non-admin', async () => {
        const pfPlanService = { isPublishedPfPlanExistById: jest.fn().mockResolvedValue(true) };
        const validation = pfPlanIdValidation({ pfPlanService });
        const req = {
            params: { id: 1 },
            query: {},
            auth: { account_type_id: 2 },
        };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
        expect(pfPlanService.isPublishedPfPlanExistById).toHaveBeenCalledWith(1);
    });
    it('sanitizes null string to null', async () => {
        const pfPlanService = { isPfPlanExistById: jest.fn().mockResolvedValue(true) };
        const validation = pfPlanIdValidation({ pfPlanService });
        const req = {
            params: { id: 'null' },
            auth: { account_type_id: ADMIN_ACCOUNT_TYPE_ID },
        };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
    });
});
