import { jest } from '@jest/globals';
import availabilityIdValidation from '../../../../middlewares/validations/common/availability-id.js';

const runParamValidation = async (params, availabilityService, options = {}) => {
    const validation = availabilityIdValidation({ availabilityService, ...options });
    const req = { params: { ...params } };
    const result = await validation.run(req);
    return result.errors;
};

const runBodyValidation = async (body, availabilityService, options = {}) => {
    const validation = availabilityIdValidation({
        availabilityService,
        isBody: true,
        ...options,
    });
    const req = { body: { ...body } };
    const result = await validation.run(req);
    return result.errors;
};

describe('availabilityIdValidation', () => {
    it('passes when availability exists (param)', async () => {
        const availabilityService = {
            isAvailabilityExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runParamValidation({ id: 1 }, availabilityService);
        expect(errors).toHaveLength(0);
        expect(availabilityService.isAvailabilityExistById).toHaveBeenCalledWith(1);
    });
    it('passes when availability exists (body)', async () => {
        const availabilityService = {
            isAvailabilityExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runBodyValidation({ id: 2 }, availabilityService);
        expect(errors).toHaveLength(0);
    });
    it('rejects when availability does not exist', async () => {
        const availabilityService = {
            isAvailabilityExistById: jest.fn().mockResolvedValue(false),
        };
        const errors = await runParamValidation({ id: 999 }, availabilityService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Availability does not exist.');
    });
    it('rejects when id is missing (required)', async () => {
        const availabilityService = { isAvailabilityExistById: jest.fn() };
        const errors = await runParamValidation({}, availabilityService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes when optional and id is absent', async () => {
        const availabilityService = { isAvailabilityExistById: jest.fn() };
        const validation = availabilityIdValidation({
            availabilityService,
            isRequired: false,
        });
        const req = { params: {} };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
    });
});
