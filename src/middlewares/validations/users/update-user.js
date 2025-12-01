import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default ({ userService, file, selectionService }) => [
    commonValidation.userIdValidation({ userService }),
    commonValidation
        .emailValidation()
        .optional()
        .notEmpty()
        .custom(async (value, { req }) => {
            if (await userService.isEmailExistByUserId(value, req.params.user_id)) {
                throw new Error('Email already exist.');
            }
        }),
    body('name')
        .trim()
        .optional()
        .notEmpty()
        .isString()
        .withMessage('Name should be string.')
        .isLength({ max: 150 })
        .withMessage('Name should not exceed 150 characters.'),
    body('birthdate')
        .trim()
        .if(body('birthdate').exists({ values: 'falsy' }))
        .isDate()
        .withMessage('Birthdate should be valid date.')
        .isISO8601()
        .withMessage('Invalid date format.')
        .isBefore(new Date().toUTCString())
        .withMessage('Birthdate should be before today.'),
    body('contact_number')
        .trim()
        .if(body('contact_number').exists({ values: 'falsy' }))
        .isString()
        .withMessage('Contact number should be string.')
        .isLength({ max: 20 })
        .withMessage('Contact number should not exceed 20 characters.')
        .isNumeric()
        .withMessage('Contact number should be numeric.'),
    body('gender')
        .trim()
        .if(body('gender').exists({ values: 'falsy' }))
        .isString()
        .withMessage('Gender should be a string.')
        .customSanitizer((value) => (value === '' ? null : value))
        .customSanitizer((value) => value.toLowerCase())
        .isIn(['male', 'female'])
        .withMessage('Gender should be either male or female.'),
    body('is_pregnant')
        .trim()
        .customSanitizer((value) => {
            try {
                value = JSON.parse(value);
            } catch (e) {
                /** empty */
            }
            return value;
        })
        .if(body('is_pregnant').exists({ values: 'falsy' }))
        .isBoolean()
        .withMessage('Is pregnant should be a boolean.'),
    body('trimester')
        .trim()
        .if(body('trimester').exists({ values: 'falsy' }))
        .isNumeric()
        .withMessage('Trimester should be a number.')
        .isInt({ gt: 0, lt: 4 })
        .withMessage('Trimester should be 1 - 3.'),
    body('given_birth_last_six_months')
        .trim()
        .customSanitizer((value) => {
            try {
                value = JSON.parse(value);
            } catch (e) {
                /** empty */
            }
            return value;
        })
        .if(body('given_birth_last_six_months').exists({ values: 'falsy' }))
        .isBoolean()
        .withMessage('Given birth last six months should be a boolean.'),
    body('months_postpartum')
        .trim()
        .if(body('months_postpartum').exists({ values: 'falsy' }))
        .isNumeric()
        .withMessage('Months postpartum should be a number.')
        .isInt({ min: 0 })
        .withMessage('Months postpartum should be a non-negative integer.'),
    body('description').trim().optional().isString().withMessage('Description should be string.'),
    commonValidation.userTypeIdValidation({ selectionService: selectionService, isOptional: true }),
    ...commonValidation.photoValidation({ field: 'photo', file: file }),
];
