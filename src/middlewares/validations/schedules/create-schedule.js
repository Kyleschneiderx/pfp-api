import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import { TIME_FORMAT } from '../../../constants/index.js';
import * as commonValidation from '../common/index.js';

export default ({ availabilityService }) => {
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
        body('description')
            .optional()
            .isString()
            .withMessage('Description should be string.')
            .isLength({ max: 1000 })
            .withMessage('Description should not exceed 1000 characters.')
            .trim(),
        body('duration').exists({ value: 'falsy' }).withMessage('Duraction is required.').isNumeric().withMessage('Duration should be numeric'),
        commonValidation.availabilityIdValidation({ availabilityService, field: 'availability_id', isBody: true, isRequired: true }),
        body('availability_metadata').exists({ value: 'falsy' }).withMessage('Availability rules are required.'),
        body('availability_metadata.*.day')
            .exists({ values: 'falsy' })
            .withMessage('Day is required.')
            .isNumeric()
            .withMessage('Day should be numeric.'),
        body('availability_metadata.*.starts_at')
            .optional({ values: 'null' })
            .isString()
            .withMessage('Time start should be string.')
            .custom((value) => {
                if (!isValidTime(value)) {
                    throw new Error('Invalid starts at');
                }

                return true;
            }),
        body('availability_metadata.*.ends_at')
            .optional({ values: 'null' })
            .isString()
            .withMessage('Time end should be string.')
            .custom((value, { req, pathValues }) => {
                if (!isValidTime(value)) {
                    throw new Error('Invalid starts at');
                }

                const today = new Date();
                const startsAt = dateFns.parse(req.body.availability_metadata[pathValues[0]].starts_at, TIME_FORMAT, today);
                const endsAt = dateFns.parse(value, TIME_FORMAT, today);

                if (dateFns.isBefore(endsAt, startsAt)) {
                    throw new Error('Time end should be after time start');
                }

                return true;
            }),
    ];
};
