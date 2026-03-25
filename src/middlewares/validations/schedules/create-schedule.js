import * as dateFns from 'date-fns';
import * as dateFnsTz from 'date-fns-tz';
import { body } from 'express-validator';
import { DATE_FORMAT, TIME_FORMAT } from '../../../constants/index.js';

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
                } catch {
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
        body('date_start')
            .optional()
            .if(body('date_start').not().isEmpty())
            .notEmpty()
            .isISO8601()
            .withMessage('Date start should be ISO 8601 date.')
            .custom((value) => {
                if (!dateFns.isValid(dateFns.parseISO(value))) {
                    throw new Error('Invalid date start');
                }

                return true;
            }),
        body('date_end')
            .optional()
            .if(body('date_end').not().isEmpty())
            .notEmpty()
            .isISO8601()
            .withMessage('Date end should be ISO 8601 date.')
            .custom((value) => {
                if (!dateFns.isValid(dateFns.parseISO(value))) {
                    throw new Error('Invalid date end');
                }

                return true;
            }),
        body('date').custom((value, { req }) => {
            const dateStart = req.body.date_start;
            const dateEnd = req.body.date_end;

            if (dateStart !== undefined && dateEnd === undefined) {
                throw new Error('Date end is required when date start is provided.');
            }

            if (dateStart === undefined && dateEnd !== undefined) {
                throw new Error('Date start is required when date end is provided.');
            }

            return true;
        }),
        body('is_active').optional().isBoolean().withMessage('Is active should be boolean.'),
    ];
};
