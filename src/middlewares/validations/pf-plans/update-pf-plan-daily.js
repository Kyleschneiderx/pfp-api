import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ exerciseService, educationService, pfPlanService, database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'pfPlan',
        load: async (id) => {
            const pfPlan = await database.models.PfPlans.findByPk(id, { paranoid: false });
            if (!pfPlan) throw new exceptions.NotFound('No record found');
            return pfPlan;
        },
    }),
    body('daily_id')
        .customSanitizer((value, { req }) => Number(value ?? req.params.pfPlanDaily))
        .trim()
        .exists({ values: 'falsy' })
        .withMessage('PF plan daily id is required.')
        .customSanitizer((value) => Number(value))
        .custom(async (value, { req }) => {
            if (Number(value) !== Number(req.params.pfPlanDaily)) {
                throw new Error('PF plan daily id does not match route param.');
            }

            if (!(await pfPlanService.isPfPlanDailyExistById(value, req.params.pfPlan))) {
                throw new Error('PF plan daily does not exists.');
            }

            return true;
        }),
    body('day')
        .trim()
        .exists({ values: 'falsy' })
        .withMessage('Day is required.')
        .customSanitizer((value) => Number(value))
        .isNumeric()
        .withMessage('Day should be numeric.'),
    body('name')
        .trim()
        .exists({ values: 'falsy' })
        .withMessage('Daily content name is required.')
        .isString()
        .withMessage('Daily content name should be string.')
        .isLength({ max: 150 })
        .withMessage('Daily content name should not exceed 150 characters.')
        .custom(async (value, { req }) => {
            if (await pfPlanService.isPfPlanDailyNameExist(value, req.body.daily_id, req.params.pfPlan)) {
                throw new Error('PF plan daily content name already exists.');
            }

            return true;
        }),
    body('requires_pfdi_update')
        .optional()
        .customSanitizer((value) => {
            if (value === '' || value === null || value === undefined) return false;
            try {
                return JSON.parse(value);
            } catch (error) {
                /** empty */
            }
            return value;
        })
        .isBoolean()
        .withMessage('Requires PFDI update should be boolean.'),
    ...commonValidation.pfPlanDailyContentsSingleValidation({ exerciseService, educationService, pfPlanService }),
];
