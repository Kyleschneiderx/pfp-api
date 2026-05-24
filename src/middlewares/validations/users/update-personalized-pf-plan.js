import { param } from 'express-validator';
import updatePfPlanValidation from '../pf-plans/update-pf-plan.js';

export default ({ exerciseService, selectionService, file, educationService, pfPlanService, userService, database }) => [
    param('user').custom(async (value, { req }) => {
        const personalizedPfPlan = await database.models.PfPlans.count({ where: { user_id: value, id: req.params.pfPlan } });
        if (!personalizedPfPlan) {
            throw new Error('PF plan does not exist.');
        }
    }),
    ...updatePfPlanValidation({ exerciseService, selectionService, file, educationService, pfPlanService, database }),
];
