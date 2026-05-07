import { param } from 'express-validator';

export default ({ pfPlanService }) => [
    param('pfPlanDaily')
        .exists({ values: 'falsy' })
        .withMessage('PF plan daily id is required.')
        .customSanitizer((value) => Number(value))
        .custom(async (value, { req }) => {
            if (!(await pfPlanService.isPfPlanDailyExistById(value, Number(req.params.pfPlan)))) {
                throw new Error('PF plan daily does not exist.');
            }

            return true;
        }),
];
