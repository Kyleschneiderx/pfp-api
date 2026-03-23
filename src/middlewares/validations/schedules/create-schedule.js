import * as dateFns from 'date-fns';
import * as dateFnsTz from 'date-fns-tz';
import { body } from 'express-validator';
import { DATE_FORMAT, TIME_FORMAT } from '../../../constants/index.js';
import { isValidMonthDay } from '../../../utils/schedule-month-range.js';

export default () => {
    const isValidTime = (time) => {
        const parsed = dateFns.parse(time, TIME_FORMAT, new Date());

        return dateFns.isValid(parsed) && time === dateFns.format(parsed, TIME_FORMAT);
    };
    return [
        body('description')
            .optional()
            .isString()
            .withMessage('Description should be string.')
            .isLength({ max: 2000 })
            .withMessage('Description should not exceed 2000 characters.'),
        body('timezone')
            .exists({ value: 'falsy' })
            .withMessage('Timezone is required.')
            .custom((value) => {
                try {
                    dateFnsTz.formatInTimeZone(new Date(), value, DATE_FORMAT);
                } catch (error) {
                    throw new Error('Invalid timezone.');
                }

                return true;
            }),
        body('availabilities').exists({ value: 'falsy' }).withMessage('Availability rules are required.'),
        body('availabilities.*.day').exists({ values: 'falsy' }).withMessage('Day is required.').isNumeric().withMessage('Day should be numeric.'),
        body('availabilities.*.starts_at')
            .optional({ values: 'null' })
            .isString()
            .withMessage('Time start should be string.')
            .custom((value) => {
                if (!isValidTime(value)) {
                    throw new Error('Invalid starts at');
                }

                return true;
            }),
        body('availabilities.*.ends_at')
            .optional({ values: 'null' })
            .isString()
            .withMessage('Time end should be string.')
            .custom((value, { req, pathValues }) => {
                if (!isValidTime(value)) {
                    throw new Error('Invalid starts at');
                }

                const today = new Date();
                const startsAt = dateFns.parse(req.body.availabilities[pathValues[0]].starts_at, TIME_FORMAT, today);
                const endsAt = dateFns.parse(value, TIME_FORMAT, today);

                if (dateFns.isBefore(endsAt, startsAt)) {
                    throw new Error('Time end should be after time start');
                }

                return true;
            }),
        body().custom((_, { req }) => {
            const hasStart = Object.prototype.hasOwnProperty.call(req.body, 'month_start');
            const hasEnd = Object.prototype.hasOwnProperty.call(req.body, 'month_end');
            if (!hasStart && !hasEnd) {
                return true;
            }
            if (hasStart !== hasEnd) {
                throw new Error('month_start and month_end must both be provided or both omitted.');
            }
            const ms = Number(req.body.month_start);
            const me = Number(req.body.month_end);
            if (!Number.isInteger(ms) || ms < 1 || ms > 12 || !Number.isInteger(me) || me < 1 || me > 12) {
                throw new Error('month_start and month_end must be integers from 1 to 12.');
            }
            return true;
        }),
        body().custom((_, { req }) => {
            const hasMs = Object.prototype.hasOwnProperty.call(req.body, 'month_start');
            const hasMe = Object.prototype.hasOwnProperty.call(req.body, 'month_end');
            const hasDs = Object.prototype.hasOwnProperty.call(req.body, 'day_start');
            const hasDe = Object.prototype.hasOwnProperty.call(req.body, 'day_end');

            if (!hasDs && !hasDe) {
                if (hasMs || hasMe) {
                    throw new Error('day_start and day_end are required when month bounds are set.');
                }
                return true;
            }
            if (hasDs !== hasDe) {
                throw new Error('day_start and day_end must both be provided or both omitted.');
            }
            if (!hasMs || !hasMe) {
                throw new Error('day_start and day_end cannot be set without month_start and month_end.');
            }
            const ds = Number(req.body.day_start);
            const de = Number(req.body.day_end);
            if (!Number.isInteger(ds) || ds < 1 || ds > 31 || !Number.isInteger(de) || de < 1 || de > 31) {
                throw new Error('day_start and day_end must be integers from 1 to 31.');
            }
            const ms = Number(req.body.month_start);
            const me = Number(req.body.month_end);
            if (!isValidMonthDay(ms, ds) || !isValidMonthDay(me, de)) {
                throw new Error('day_start and day_end must be valid calendar days for their months.');
            }
            return true;
        }),
        body('is_active').optional().isBoolean().withMessage('Is active should be boolean.'),
    ];
};
