import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default ({ scheduleService, paymentService, database }) => [
    commonValidation.scheduleIdValidation({ scheduleService, field: 'schedule_id', isBody: true, isRequired: true }),
    body('stripe_price_id')
        .exists({ values: 'falsy' })
        .withMessage('Duration is required')
        .isString()
        .withMessage('Duration id should be string.')
        .custom(async (value) => {
            try {
                await paymentService.isVisitPriceExist(value);
            } catch (error) {
                throw new Error('Duration id does not exist');
            }

            return true;
        }),
    body('voucher_id')
        .optional()
        .if(body('voucher_id').not().isEmpty())
        .exists({ values: 'falsy' })
        .withMessage('Voucher id is required')
        .custom(async (value) => {
            try {
                if (!(await database.models.UserPromoCodes.count({ where: { id: value, claimed_at: null } }))) {
                    throw new Error('Voucher id does not exist');
                }

                return true;
            } catch (error) {
                throw new Error('Voucher id does not exist');
            }
        }),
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
