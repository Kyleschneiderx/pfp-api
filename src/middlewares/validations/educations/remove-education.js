import * as commonValidation from '../common/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ educationService, database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'education',
        load: async (id) => {
            const education = await database.models.Educations.findByPk(id);
            if (!education) throw new exceptions.NotFound('No record found');
            return education;
        },
    }),
    commonValidation.educationIdValidation({ educationService, field: 'education' }).custom(async (value) => {
        if (await educationService.isEducationAssociatedWithPfPlan(value)) {
            throw new Error('Education is associated with a PF plan');
        }

        return true;
    }),
];
