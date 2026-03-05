import { body } from 'express-validator';
import photoValidation from './photo.js';
import emailValidation from './email.js';

export default ({ userService, file }) => [
    emailValidation()
        .exists({ values: 'falsy' })
        .withMessage('Email is required.')
        .custom(async (value) => {
            if (await userService.isEmailExist(value)) {
                throw new Error('Email already exist.');
            }
        }),
    body('name').trim().exists({ values: 'falsy' }).withMessage('Name is required.').isString().isLength({ max: 150 }),
    body('birthdate')
        .trim()
        .if(body('birthdate').exists({ values: 'falsy' }))
        .isDate()
        .withMessage('Birthdate should be a valid date.')
        .isISO8601()
        .withMessage('Invalid date format.')
        .isBefore(new Date().toUTCString())
        .withMessage('Birthdate should be before today.'),
    body('gender')
        .trim()
        .if(body('gender').exists({ values: 'falsy' }))
        .isString()
        .withMessage('Gender should be a string.')
        .customSanitizer((value) => (value === '' ? null : value))
        .customSanitizer((value) => value.toLowerCase())
        .isIn(['male', 'female', 'other'])
        .withMessage('Gender should be either male, female, or other.'),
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
    body('contact_number')
        .trim()
        .if(body('contact_number').exists({ values: 'falsy' }))
        .isString()
        .withMessage('Contact number should be string.')
        .isLength({ max: 20 })
        .withMessage('Contact number should not exceed 20 characters.')
        .isNumeric(),
    ...photoValidation({ field: 'photo', file: file }),
];
