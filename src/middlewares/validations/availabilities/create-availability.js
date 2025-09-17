import * as dateFnsTz from 'date-fns-tz';
import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import { DATE_FORMAT, TIME_FORMAT } from '../../../constants/index.js';

export default () => {
    const isValidTime = (time) => {
        const parsed = dateFns.parse(time, TIME_FORMAT, new Date());

        return dateFns.isValid(parsed) && time === dateFns.format(parsed, TIME_FORMAT);
    };
    return [
        body('name')
            .exists({ values: 'falsy' })
            .withMessage('Name is required.')
            .isString()
            .withMessage('Name should be string.')
            .isLength({ max: 150 })
            .withMessage('Name should not exceed 150 characters.')
            .trim(),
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
        body('rules').exists({ value: 'falsy' }).withMessage('Availability rules are required.'),
        body('rules.*.day').exists({ values: 'falsy' }).withMessage('Day is required.').isNumeric().withMessage('Day should be numeric.'),
        body('rules.*.starts_at')
            .optional({ values: 'null' })
            .isString()
            .withMessage('Time start should be string.')
            .custom((value) => {
                if (!isValidTime(value)) {
                    throw new Error('Invalid starts at');
                }

                return true;
            }),
        body('rules.*.ends_at')
            .optional({ values: 'null' })
            .isString()
            .withMessage('Time end should be string.')
            .custom((value, { req, pathValues }) => {
                if (!isValidTime(value)) {
                    throw new Error('Invalid starts at');
                }

                const today = new Date();
                const startsAt = dateFns.parse(req.body.rules[pathValues[0]].starts_at, TIME_FORMAT, today);
                const endsAt = dateFns.parse(value, TIME_FORMAT, today);

                if (dateFns.isBefore(endsAt, startsAt)) {
                    throw new Error('Time end should be after time start');
                }

                return true;
            }),
    ];
};
