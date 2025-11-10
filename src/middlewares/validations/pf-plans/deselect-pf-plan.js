import { param } from 'express-validator';

export default ({ pfPlanService }) => [
    param('pfPlan').custom(async (value, { req }) => {
        const isPfPlanSelected = await pfPlanService.isPfPlanSelectedById(value, req.auth.user_id);

        if (!isPfPlanSelected) {
            throw new Error('PF plan is not selected.');
        }

        return true;
    }),
];
