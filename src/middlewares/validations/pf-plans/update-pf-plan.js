import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';
import { DRAFT_PF_PLAN_STATUS_ID, PUBLISHED_PF_PLAN_STATUS_ID } from '../../../constants/index.js';

export default ({ exerciseService, educationService, pfPlanService, selectionService, file }) => [
    body('name')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('Name is required.')
        .isString()
        .withMessage('Name should be string.')
        .isLength({ max: 150 })
        .withMessage('Name should not exceed 150 characters.')
        .custom(async (value, { req }) => {
            if (await pfPlanService.isPfPlanNameExist(value, req.params.pfPlan)) {
                throw new Error('PF plan name already exists.');
            }

            return true;
        }),
    body('description').trim().optional().notEmpty().isString().withMessage('Description should be string.'),
    body('category_id')
        .optional()
        .customSanitizer((value) => JSON.parse(value))
        .isArray()
        .withMessage('PF plan category should be array.')
        .custom(async (value) => {
            if (value.length > 0) {
                const isCategoryExistMap = await Promise.all(value.map((category) => selectionService.isContentCategoryExistById(category)));

                if (isCategoryExistMap.includes(false)) {
                    throw new Error(`PF plan category  does not exist.`);
                }
            }
        }),
    body('is_custom')
        .optional()
        .notEmpty()
        .customSanitizer((value) => {
            try {
                value = JSON.parse(value);
            } catch (error) {
                /** empty */
            }
            return value;
        })
        .isBoolean()
        .withMessage('PF plan custom state should be boolean.'),
    body('trimester')
        .if(body('trimester').exists({ values: 'falsy' }))
        .isNumeric()
        .withMessage('Trimester should be a number.')
        .isInt({ gte: 0, lt: 5 })
        .withMessage('Trimester should be 1 - 4.'),
    body('content').trim().optional().notEmpty().isString().withMessage('Content should be string.'),
    commonValidation
        .statusIdValidation({
            selectionService,
            allowedStatuses: [DRAFT_PF_PLAN_STATUS_ID, PUBLISHED_PF_PLAN_STATUS_ID],
            isRequired: false,
        })
        .if(body('dailies').isEmpty())
        .custom(async (value, { req }) => {
            if (value === PUBLISHED_PF_PLAN_STATUS_ID) {
                if (!(await pfPlanService.hasDailies(req.params.pfPlan))) {
                    throw new Error('PF plan must have daily content.');
                }
            }
            return true;
        }),
    ...commonValidation.photoValidation({ field: 'photo', file: file }),
    commonValidation.mediaUrlValidation({ file }),
    commonValidation.mediaUploadValidation({ file }),
    body('dailies')
        .if(body('dailies').exists({ value: 'falsy' }))
        .customSanitizer((value) => {
            if (value === '') return undefined;

            try {
                value = JSON.parse(value);
            } catch (error) {
                /** empty */
            }

            return value;
        }),
    body('dailies.*.daily_id')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('PF plan daily id is required.')
        .custom(async (value, { req }) => {
            if (!(await pfPlanService.isPfPlanDailyExistById(value, req.params.pfPlan))) {
                throw new Error('PF plan daily does not exists.');
            }

            return true;
        }),
    body('dailies.*.day')
        .trim()
        .exists({ values: 'falsy' })
        .withMessage('Day is required.')
        .customSanitizer((value) => Number(value))
        .isNumeric()
        .withMessage('Day should be numeric.'),
    body('dailies.*.name')
        .trim()
        .exists({ values: 'falsy' })
        .withMessage('Daily content name is required.')
        .isString()
        .withMessage('Daily content name should be string.')
        .isLength({ max: 150 })
        .withMessage('Daily content name should not exceed 150 characters.')
        .custom(async (value, { req, pathValues }) => {
            if (await pfPlanService.isPfPlanDailyNameExist(value, req.body.dailies[pathValues[0]].daily_id, req.params.pfPlan)) {
                throw new Error('PF plan daily content name already exists.');
            }

            return true;
        }),
    body('dailies.*.requires_pfdi_update')
        .optional()
        .customSanitizer((value) => {
            if (value === '' || value === null || value === undefined) return false;
            try {
                value = JSON.parse(value);
            } catch (error) {
                /** empty */
            }
            return value;
        })
        .isBoolean()
        .withMessage('Requires PFDI update should be boolean.'),
    ...commonValidation.pfPlanDailyContentsValidation({ exerciseService, educationService, pfPlanService }),
];
