import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default () => [
    body('diary_date')
        .exists({ values: 'falsy' })
        .withMessage('Diary date is required')
        .isString()
        .withMessage('Diary date should be string')
        .custom((value) => {
            if (!value || !dateFns.isValid(new Date(value))) {
                throw new Error('Invalid diary date');
            }

            return true;
        })
        .customSanitizer((value) => {
            if (value == null || value === '') return value;
            const d = new Date(value);
            return dateFns.isValid(d) ? d.toISOString().slice(0, 10) : value;
        })
        .trim(),
    body('time_slots').optional().isArray().withMessage('Time slots should be array'),
    ...commonValidation.bladderDiaryTimeSlotsValidation(),
    body('pads_used').optional().isInt({ min: 0 }).withMessage('Pads used should be a non-negative integer').toInt(),
    body('diapers_used').optional().isInt({ min: 0 }).withMessage('Diapers used should be a non-negative integer').toInt(),
];
