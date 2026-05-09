import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';
import { DRAFT_PF_PLAN_STATUS_ID, PUBLISHED_PF_PLAN_STATUS_ID } from '../../../constants/index.js';

export default ({ selectionService, file, pfPlanService }) => [
    body('name')
        .trim()
        .exists({ values: 'falsy' })
        .withMessage('Name is required.')
        .isString()
        .withMessage('Name should be string.')
        .isLength({ max: 150 })
        .withMessage('Name should not exceed 150 characters.')
        .custom(async (value) => {
            if (await pfPlanService.isPfPlanNameExist(value)) {
                throw new Error('PF plan name already exists.');
            }

            return true;
        }),
    body('description').trim().exists({ value: 'falsy' }).isString().withMessage('Description should be string.'),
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
        .exists({ values: 'falsy' })
        .withMessage('PF plan custom state is required.')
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
    body('content').trim().exists({ value: 'falsy' }).isString().withMessage('Content should be string.'),
    commonValidation.statusIdValidation({ selectionService, allowedStatuses: [DRAFT_PF_PLAN_STATUS_ID, PUBLISHED_PF_PLAN_STATUS_ID] }),
    body('reference_pf_plan_id')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Reference PF plan id should be a valid integer.')
        .custom(async (value) => {
            if (!(await pfPlanService.isPfPlanExistById(Number(value)))) {
                throw new Error('Reference PF plan does not exist.');
            }

            return true;
        }),
    ...commonValidation.photoValidation({ field: 'photo', file: file, isRequired: false }),
    commonValidation.mediaUrlValidation({ file }),
    commonValidation.mediaUploadValidation({ file }),
];
