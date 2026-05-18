import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default ({ customFormService }) => [
    commonValidation.providerOwnershipValidation({
        param: 'customForm',
        load: (id) => customFormService.getByPk(id),
    }),
    body('name')
        .trim()
        .optional()
        .isString()
        .withMessage('Name should be a string.')
        .isLength({ max: 255 })
        .withMessage('Name should not exceed 255 characters.'),
    body('schema')
        .optional()
        .custom((value) => {
            if (value === undefined || value === null) return true;
            let parsed = value;
            if (typeof value === 'string') {
                try {
                    parsed = JSON.parse(value);
                } catch {
                    parsed = null;
                }
            }
            if (parsed !== null && typeof parsed !== 'object') throw new Error('Schema must be a valid JSON object.');
            return true;
        }),
];
