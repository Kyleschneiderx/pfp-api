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
    body('time_slots.*.food_drink_medication').optional().isString().withMessage('Food/drink/medication must be a string').trim(),
    body('time_slots.*.bowel_movement')
        .optional()
        .custom((value) => {
            if ([true, false, 'yes', 'no'].includes(value)) return true;
            throw new Error('Bowel movement must be yes, no, or boolean');
        }),
    body('time_slots.*.bowel_urgency')
        .optional()
        .customSanitizer((value) => (value === '' ? undefined : Number(value)))
        .isInt({ min: 1, max: 3 })
        .withMessage('Bowel urgency must be 1 (mild) to 3 (strong)'),
    body('time_slots.*.pains_discomfort')
        .optional()
        .customSanitizer((value) => (value === '' ? undefined : Number(value)))
        .isInt({ min: 1, max: 3 })
        .withMessage('Pains/discomfort must be 1 (mild) to 3 (strong)'),
    body('time_slots.*.stool_type')
        .optional()
        .customSanitizer((value) => (value === '' ? undefined : Number(value)))
        .isInt({ min: 1, max: 7 })
        .withMessage('Stool type must be 1–7 (Bristol Stool Form Scale)'),
    body('time_slots.*.accidents_leakage').optional().isString().withMessage('Accidents/leakage must be a string').trim(),
];
