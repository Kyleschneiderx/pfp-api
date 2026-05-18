import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ selectionService, file, exerciseService, database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'exercise',
        load: async (id) => {
            const exercise = await database.models.Exercises.findByPk(id);
            if (!exercise) throw new exceptions.NotFound('No record found');
            return exercise;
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
            if (await exerciseService.isExerciseNameExist(value, req.params.exercise)) {
                throw new Error('Exercise name already exists.');
            }

            return true;
        }),
    body('category_id')
        .optional()
        .notEmpty()
        .withMessage('Exercise category is required.')
        .customSanitizer((value) => Number(value))
        .custom(async (value) => {
            if (!(await selectionService.isExerciseCategoryExistById(value))) {
                throw new Error('Exercise category does not exist.');
            }
        }),
    body('sets')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('Number of sets is required.')
        .customSanitizer((value) => Number(value))
        .isNumeric()
        .withMessage('Sets should be numeric.')
        .isInt({ gt: 0 })
        .withMessage('Sets should be greater than 0.'),
    body('reps')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('Number of reps is required.')
        .customSanitizer((value) => Number(value))
        .isNumeric()
        .withMessage('Reps should be numeric.')
        .isInt({ gt: 0 })
        .withMessage('Reps should be greater than 0.'),
    body('hold')
        .optional()
        .customSanitizer((value) => Number(value))
        .isNumeric()
        .withMessage('Hold should be numeric.'),
    body('rest')
        .trim()
        .optional()
        .notEmpty()
        .withMessage('Number of rest is required.')
        .customSanitizer((value) => Number(value))
        .isNumeric()
        .withMessage('Rest should be numeric.')
        .isInt({ gt: 0 })
        .withMessage('Rest should be greater than 0.'),
    body('description').trim().optional().isString().withMessage('Description should be string.'),
    body('how_to').trim().optional().isString().withMessage('How to should be string.'),
    ...commonValidation.photoValidation({ field: 'photo', file: file }),
    commonValidation.videoValidation({ field: 'video', file: file }),
];
