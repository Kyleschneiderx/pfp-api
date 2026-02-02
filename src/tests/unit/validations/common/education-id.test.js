import { jest } from '@jest/globals';
import educationIdValidation from '../../../../middlewares/validations/common/education-id.js';

const runParamValidation = async (params, educationService, options = {}) => {
    const validation = educationIdValidation({ educationService, ...options });
    const req = { params: { ...params } };
    const result = await validation.run(req);
    return result.errors;
};

const runBodyValidation = async (body, educationService, options = {}) => {
    const validation = educationIdValidation({ educationService, isBody: true, ...options });
    const req = { body: { ...body } };
    const result = await validation.run(req);
    return result.errors;
};

describe('educationIdValidation', () => {
    it('passes when education exists (param)', async () => {
        const educationService = {
            isEducationExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runParamValidation({ id: 1 }, educationService);
        expect(errors).toHaveLength(0);
        expect(educationService.isEducationExistById).toHaveBeenCalledWith(1);
    });
    it('passes when education exists (body)', async () => {
        const educationService = {
            isEducationExistById: jest.fn().mockResolvedValue(true),
        };
        const errors = await runBodyValidation({ id: 2 }, educationService);
        expect(errors).toHaveLength(0);
    });
    it('rejects when education does not exist', async () => {
        const educationService = {
            isEducationExistById: jest.fn().mockResolvedValue(false),
        };
        const errors = await runParamValidation({ id: 999 }, educationService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors[0].msg).toBe('Education does not exist.');
    });
    it('rejects when id is missing (required)', async () => {
        const educationService = { isEducationExistById: jest.fn() };
        const errors = await runParamValidation({}, educationService);
        expect(errors.length).toBeGreaterThan(0);
    });
    it('passes when optional and id is absent', async () => {
        const educationService = { isEducationExistById: jest.fn() };
        const validation = educationIdValidation({
            educationService,
            isRequired: false,
        });
        const req = { params: {} };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
        expect(educationService.isEducationExistById).not.toHaveBeenCalled();
    });
    it('uses custom field name', async () => {
        const educationService = {
            isEducationExistById: jest.fn().mockResolvedValue(true),
        };
        const validation = educationIdValidation({
            educationService,
            field: 'education_id',
        });
        const req = { params: { education_id: 5 } };
        const result = await validation.run(req);
        expect(result.errors).toHaveLength(0);
        expect(educationService.isEducationExistById).toHaveBeenCalledWith(5);
    });
});
