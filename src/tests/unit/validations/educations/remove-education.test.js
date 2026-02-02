import { jest } from '@jest/globals';
import removeEducationValidation from '../../../../middlewares/validations/educations/remove-education.js';

const runValidation = async (params, educationService) => {
    const validations = removeEducationValidation({ educationService });
    const req = { params: { ...params } };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    const errors = results.flatMap((r) => r.errors);
    return errors;
};

describe('removeEducationValidation', () => {
    it('passes when education exists and is not associated with PF plan', async () => {
        const educationService = {
            isEducationExistById: jest.fn().mockResolvedValue(true),
            isEducationAssociatedWithPfPlan: jest.fn().mockResolvedValue(false),
        };
        const errors = await runValidation({ id: 1 }, educationService);
        expect(errors).toHaveLength(0);
        expect(educationService.isEducationExistById).toHaveBeenCalledWith(1);
        expect(educationService.isEducationAssociatedWithPfPlan).toHaveBeenCalledWith(1);
    });

    it('rejects when education is associated with a PF plan', async () => {
        const educationService = {
            isEducationExistById: jest.fn().mockResolvedValue(true),
            isEducationAssociatedWithPfPlan: jest.fn().mockResolvedValue(true),
        };
        const errors = await runValidation({ id: 5 }, educationService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Education is associated with a PF plan')).toBe(true);
    });

    it('rejects when education does not exist', async () => {
        const educationService = {
            isEducationExistById: jest.fn().mockResolvedValue(false),
            isEducationAssociatedWithPfPlan: jest.fn().mockResolvedValue(false),
        };
        const errors = await runValidation({ id: 999 }, educationService);
        expect(errors.length).toBeGreaterThan(0);
    });

    it('rejects when id is missing', async () => {
        const educationService = {
            isEducationExistById: jest.fn(),
            isEducationAssociatedWithPfPlan: jest.fn(),
        };
        const errors = await runValidation({}, educationService);
        expect(errors.length).toBeGreaterThan(0);
    });
});
