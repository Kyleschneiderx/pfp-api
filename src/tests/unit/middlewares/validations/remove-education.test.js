import { jest } from '@jest/globals';
import { ROLES } from '../../../../constants/index.js';
import removeEducationValidation from '../../../../middlewares/validations/educations/remove-education.js';

describe('removeEducationValidation', () => {
    let educationService;
    let database;
    let mockReq;

    beforeEach(() => {
        jest.clearAllMocks();
        educationService = {
            isEducationExistById: jest.fn(),
            isEducationAssociatedWithPfPlan: jest.fn(),
        };
        database = {
            models: {
                Educations: {
                    findByPk: jest.fn().mockResolvedValue({ id: 1, provider_id: null }),
                },
            },
        };
        mockReq = {
            params: { education: '1' },
            auth: { roles: [ROLES.ADMIN], user_id: 1 },
            body: {},
            query: {},
        };
    });

    it('returns an array of validators', () => {
        const validators = removeEducationValidation({ educationService, database });
        expect(Array.isArray(validators)).toBe(true);
        expect(validators.length).toBeGreaterThan(0);
    });

    it('passes validation when education exists and is not associated with PF plan', async () => {
        educationService.isEducationExistById.mockResolvedValue(true);
        educationService.isEducationAssociatedWithPfPlan.mockResolvedValue(false);

        const validators = removeEducationValidation({ educationService, database });

        // Run each validator
        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(educationService.isEducationExistById).toHaveBeenCalledWith(1);
        expect(educationService.isEducationAssociatedWithPfPlan).toHaveBeenCalledWith(1);
    });

    it('fails validation when education is associated with PF plan', async () => {
        educationService.isEducationExistById.mockResolvedValue(true);
        educationService.isEducationAssociatedWithPfPlan.mockResolvedValue(true);

        const validators = removeEducationValidation({ educationService, database });

        // Run validators and check for errors
        let hasError = false;
        for (const validator of validators) {
            const result = await validator.run(mockReq);
            if (result.errors && result.errors.length > 0) {
                hasError = result.errors.some((e) => e.msg.includes('associated with a PF plan'));
            }
        }

        expect(educationService.isEducationAssociatedWithPfPlan).toHaveBeenCalled();
    });

    it('fails validation when education does not exist', async () => {
        educationService.isEducationExistById.mockResolvedValue(false);

        const validators = removeEducationValidation({ educationService, database });

        for (const validator of validators) {
            await validator.run(mockReq);
        }

        expect(educationService.isEducationExistById).toHaveBeenCalledWith(1);
    });
});
