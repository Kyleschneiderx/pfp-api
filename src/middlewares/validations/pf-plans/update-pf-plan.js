import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';
import { DRAFT_PF_PLAN_STATUS_ID, PUBLISHED_PF_PLAN_STATUS_ID } from '../../../constants/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ pfPlanService, selectionService, file, database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'pfPlan',
        load: async (id) => {
            const pfPlan = await database.models.PfPlans.findByPk(id, { paranoid: false });
            if (!pfPlan) throw new exceptions.NotFound('No record found');
            return pfPlan;
        },
    }),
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
    commonValidation.statusIdValidation({
        selectionService,
        allowedStatuses: [DRAFT_PF_PLAN_STATUS_ID, PUBLISHED_PF_PLAN_STATUS_ID],
        isRequired: false,
    }),
    ...commonValidation.photoValidation({ field: 'photo', file: file }),
    commonValidation.mediaUrlValidation({ file }),
    commonValidation.mediaUploadValidation({ file }),
];
