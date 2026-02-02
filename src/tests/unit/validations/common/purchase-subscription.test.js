import { jest } from '@jest/globals';
import purchaseSubscriptionValidation from '../../../../middlewares/validations/common/purchase-subscription.js';

const runValidation = async (body, miscellaneousService, auth) => {
    const validation = purchaseSubscriptionValidation({ miscellaneousService });
    const req = { body: { ...body }, auth };
    const result = await validation.run(req);
    return result.errors;
};

describe('purchaseSubscriptionValidation', () => {
    it('passes when reference is unique', async () => {
        const miscellaneousService = {
            getPaymentByOriginalReference: jest.fn().mockResolvedValue(null),
        };
        const errors = await runValidation({ reference: 'ref-123' }, miscellaneousService, { user_id: 1 });
        expect(errors).toHaveLength(0);
    });
    it('passes when existing transaction belongs to same user', async () => {
        const miscellaneousService = {
            getPaymentByOriginalReference: jest.fn().mockResolvedValue({ user_id: 1 }),
        };
        const errors = await runValidation({ reference: 'ref-123' }, miscellaneousService, { user_id: 1 });
        expect(errors).toHaveLength(0);
    });
    it('rejects when reference is missing', async () => {
        const miscellaneousService = { getPaymentByOriginalReference: jest.fn() };
        const errors = await runValidation({}, miscellaneousService, { user_id: 1 });
        expect(errors.length).toBeGreaterThan(0);
    });
    it('rejects when transaction exists for different user', async () => {
        const miscellaneousService = {
            getPaymentByOriginalReference: jest.fn().mockResolvedValue({ user_id: 2 }),
        };
        const errors = await runValidation({ reference: 'ref-123' }, miscellaneousService, { user_id: 1 });
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Transaction already exist.');
    });
});
