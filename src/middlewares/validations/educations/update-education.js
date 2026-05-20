import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';
import { DRAFT_EDUCATION_STATUS_ID, PUBLISHED_EDUCATION_STATUS_ID } from '../../../constants/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ educationService, selectionService, file, pfPlanService, database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'education',
        load: async (id) => {
            const education = await database.models.Educations.findByPk(id);
            if (!education) throw new exceptions.NotFound('No record found');
            return education;
        },
    }),
    body('title')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('Title is required.')
        .isString()
        .withMessage('Title should be string.')
        .isLength({ max: 150 })
        .withMessage('Title should not exceed 150 characters.')
        .custom(async (value, { req }) => {
            if (await educationService.isEducationTitleExist(value, req.params.education)) {
                throw new Error('Education title already exists.');
            }

            return true;
        }),
    body('category_id')
        .optional()
        .customSanitizer((value) => JSON.parse(value))
        .isArray()
        .withMessage('Education category should be array.')
        .custom(async (value) => {
            if (value.length > 0) {
                const isCategoryExistMap = await Promise.all(value.map((category) => selectionService.isContentCategoryExistById(category)));

                if (isCategoryExistMap.includes(false)) {
                    throw new Error(`Education category  does not exist.`);
                }
            }
        }),
    body('description')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('Description is required.')
        .isString()
        .withMessage('Description should be string.')
        .isLength({ max: 60 })
        .withMessage('Description should not exceed 60 characters.'),
    body('content').trim().optional().notEmpty().isString().withMessage('Content should be string.'),
    commonValidation.statusIdValidation({
        selectionService,
        allowedStatuses: [DRAFT_EDUCATION_STATUS_ID, PUBLISHED_EDUCATION_STATUS_ID],
        isRequired: false,
    }),
    ...commonValidation.photoValidation({ field: 'photo', file: file }),
    commonValidation.mediaUrlValidation({ file }),
    commonValidation.mediaUploadValidation({ file }),
    commonValidation.pfPlanIdValidation({ pfPlanService, field: 'reference_pf_plan_id', isBody: true, isRequired: false }),
];
