import * as commonValidation from '../common/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'pfPlan',
        load: async (id) => {
            const pfPlan = await database.models.PfPlans.findByPk(id, { paranoid: false });
            if (!pfPlan) throw new exceptions.NotFound('No record found');
            return pfPlan;
        },
    }),
];
