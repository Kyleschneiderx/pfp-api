import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default ({ userService, miscellaneousService, pfPlanService }) => [
    commonValidation.userAccessUserIdValidation({ userService }),
    body('answers').exists({ value: 'falsy' }).withMessage('Answer is required.').isArray(),
    body('answers.*.question_id')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('Survey question is required.')
        .custom(async (value) => {
            if (!(await miscellaneousService.isSurveyQuestionExistById(value))) {
                throw new Error('Survey question does not exists.');
            }

            return true;
        }),
    body('answers.*.yes_no').trim().exists({ value: 'falsy' }).withMessage('Answer for yes or no is required.'),
    body('answers.*.if_yes_how_much_bother')
        .trim()
        .if(body('answers.*.yes_no').equals('yes'))
        .exists({ value: 'falsy' })
        .custom((value) => value)
        .withMessage('Answer for if yes, how much does it bother you? is required.'),
    body('pf_plan_id')
        .optional()
        .customSanitizer((value) => (value === 'null' || value === null || value === undefined ? null : Number(value)))
        .custom(async (value, { req }) => {
            const userPfPlan = await pfPlanService.getUserPfPlan(req.auth.user_id);

            if (userPfPlan && (value === null || value === undefined)) {
                throw new Error('PF plan id is required when user has an assigned PF plan.');
            }

            if (value !== null && value !== undefined) {
                const pfPlanExists = await pfPlanService.isPfPlanExistById(value);
                if (!pfPlanExists) {
                    throw new Error('PF plan does not exist.');
                }
            }

            return true;
        }),
    body('day')
        .optional()
        .customSanitizer((value) => (value === 'null' || value === null || value === undefined ? null : Number(value)))
        .isInt({ min: 1 })
        .withMessage('Day must be a positive integer.')
        .custom(async (value, { req }) => {
            const userPfPlan = await pfPlanService.getUserPfPlan(req.auth.user_id);

            if (userPfPlan && (value === null || value === undefined)) {
                throw new Error('Day is required when user has an assigned PF plan.');
            }

            return true;
        }),
];
