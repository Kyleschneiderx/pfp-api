import { param } from 'express-validator';
import createPfPlanValidation from '../pf-plans/create-pf-plan.js';

export default ({ exerciseService, selectionService, file, educationService, pfPlanService, userService }) => [
    param('user').custom(async (value) => {
        if (await userService.hasPersonalizePfPlan(value)) {
            throw new Error('Personalize PF plan already exist.');
        }
    }),
    ...createPfPlanValidation({ exerciseService, selectionService, file, educationService, pfPlanService }),
];
