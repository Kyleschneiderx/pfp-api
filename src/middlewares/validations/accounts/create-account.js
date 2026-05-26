import { body } from 'express-validator';
import photoValidation from '../common/photo.js';
import emailValidation from '../common/email.js';
import passwordValidation from '../common/password.js';

export default ({ accountService, file, helper }) => [
    emailValidation()
        .exists({ values: 'falsy' })
        .withMessage('Email is required.')
        .custom(async (value) => {
            if (await accountService.get({ email: value })) {
                throw new Error('Email already exist.');
            }
        }),
    ...passwordValidation({ field: 'password' }),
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
    body('contact_number')
        .trim()
        .if(body('contact_number').exists({ values: 'falsy' }))
        .isString()
        .withMessage('Contact number should be string.')
        .isLength({ max: 20 })
        .withMessage('Contact number should not exceed 20 characters.')
        .isNumeric(),
    body('role_id').exists({ values: 'falsy' }).withMessage('Role is required.'),
    body('license').customSanitizer((value) => helper.parseJsonValue(value)),
    body('addresses')
        .customSanitizer((value) => helper.parseJsonValue(value))
        .optional()
        .isArray({ max: 20 })
        .withMessage('Addresses should be an array with a maximum of 20 items.'),
    body('settings').customSanitizer((value) => helper.parseJsonValue(value)),
    body('npi').trim(),
    ...photoValidation({ field: 'photo', file: file }),
];
