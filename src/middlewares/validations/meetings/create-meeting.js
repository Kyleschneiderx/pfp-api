import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default ({ scheduleService }) => [
    commonValidation.scheduleIdValidation({ scheduleService, field: 'schedule_id', isBody: true, isRequired: true }),
    body('starts_at')
        .exists({ values: 'falsy' })
        .withMessage('Starts at is required')
        .isString()
        .withMessage('Starts at should be string.')
        .custom(async (value) => {
            if (!dateFns.isValid(new Date(value))) {
                throw new Error('Invalid starts at date');
            }

            if (dateFns.isBefore(new Date(value), new Date())) {
                throw new Error('Starts at should be later than the current time');
            }

            return true;
        })
        .customSanitizer((value) => new Date(value).toISOString())
        .trim(),
];
