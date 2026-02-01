import { jest } from '@jest/globals';
import packageIdValidation from '../../../../middlewares/validations/common/package-id.js';

const runValidation = async (body, selectionService) => {
    const validation = packageIdValidation({ selectionService });
    const req = { body: { ...body } };
    const result = await validation.run(req);
    return result.errors;
};

describe('packageIdValidation', () => {
    it('passes when package exists and sets req.subscriptionPackage', async () => {
        const pkg = {
            dataValues: {
                price: 99900,
                discounted_price: 89900,
            },
        };
        const selectionService = {
            getSubscriptionPackageById: jest.fn().mockResolvedValue(pkg),
        };
        const errors = await runValidation({ package_id: 1 }, selectionService);
        expect(errors).toHaveLength(0);
        expect(selectionService.getSubscriptionPackageById).toHaveBeenCalledWith(1);
    });
    it('rejects when package does not exist', async () => {
        const selectionService = {
            getSubscriptionPackageById: jest.fn().mockResolvedValue(null),
        };
        const errors = await runValidation({ package_id: 999 }, selectionService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Subscription package does not exist.');
    });
    it('rejects when package_id is missing', async () => {
        const selectionService = { getSubscriptionPackageById: jest.fn() };
        const errors = await runValidation({}, selectionService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('divides price by 100', async () => {
        const pkg = { dataValues: { price: 99900 } };
        const selectionService = {
            getSubscriptionPackageById: jest.fn().mockResolvedValue(pkg),
        };
        const validation = packageIdValidation({ selectionService });
        const req = { body: { package_id: 1 } };
        await validation.run(req);
        expect(req.subscriptionPackage.dataValues.price).toBe(999);
    });
});
