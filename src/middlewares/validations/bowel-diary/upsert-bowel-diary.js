import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

const TIME_FORMAT_SHORT = 'HH:mm';

const isValidTimeString = (time) => {
    if (!time) return true;
    const base = new Date(0);
    const formats = ['HH:mm:ss', TIME_FORMAT_SHORT];
    return formats.some((format) => {
        try {
            const parsed = dateFns.parse(time, format, base);
            return dateFns.isValid(parsed) && time === dateFns.format(parsed, format);
        } catch {
            return false;
        }
    });
};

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
    body('woke_up_at')
        .optional()
        .isString()
        .withMessage('Woke up at must be a string')
        .trim()
        .custom((value) => {
            if (!value) return true;
            if (!isValidTimeString(value)) {
                throw new Error('Woke up at must be HH:mm or HH:mm:ss');
            }
            return true;
        }),
    body('went_to_sleep_at')
        .optional()
        .isString()
        .withMessage('Went to sleep at must be a string')
        .trim()
        .custom((value) => {
            if (!value) return true;
            if (!isValidTimeString(value)) {
                throw new Error('Went to sleep at must be HH:mm or HH:mm:ss');
            }
            return true;
        }),
    body('time_slots').optional().isArray().withMessage('Time slots should be array'),
    ...commonValidation.bowelDiaryTimeSlotsValidation(),
];
