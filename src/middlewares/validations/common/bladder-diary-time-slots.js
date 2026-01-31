import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import { TIME_FORMAT } from '../../../constants/index.js';

const TIME_FORMAT_SHORT = 'HH:mm';

const isValidTimeString = (time) => {
    if (!time) return true;
    const base = new Date(0);
    const formats = [TIME_FORMAT, TIME_FORMAT_SHORT];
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
    body('time_slots.*.time')
        .optional()
        .isString()
        .withMessage('Time must be a string')
        .trim()
        .custom((value) => {
            if (!isValidTimeString(value)) {
                throw new Error('Time must be in HH:mm or HH:mm:ss format');
            }
            return true;
        }),
    body('time_slots.*.trips_to_bathroom')
        .optional()
        .customSanitizer((value) => (value === '' ? undefined : Number(value)))
        .isInt({ min: 0 })
        .withMessage('Trips to bathroom must be a non-negative integer'),
    body('time_slots.*.urine_amount').optional().isIn(['sm', 'med', 'lg']).withMessage('Urine amount must be one of sm, med, lg'),
    body('time_slots.*.accidental_leaks').optional().isIn(['sm', 'med', 'lg']).withMessage('Accidental leaks must be one of sm, med, lg'),
    body('time_slots.*.strong_urge')
        .optional()
        .custom((value) => {
            if ([true, false, 'yes', 'no'].includes(value)) return true;
            throw new Error('Strong urge must be yes, no, or boolean');
        }),
    body('time_slots.*.drinks_kind').optional().isString().withMessage('Drinks kind must be a string').trim(),
    body('time_slots.*.drinks_amount').optional().isString().withMessage('Drinks amount must be a string').trim(),
    body('time_slots.*.activity').optional().isString().withMessage('Activity must be a string').trim(),
];
