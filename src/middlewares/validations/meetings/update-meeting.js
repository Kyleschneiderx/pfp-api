import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';
import createScheduleValidation from './create-meeting.js';

export default ({ availabilityService, scheduleService, database }) => [
    commonValidation.scheduleIdValidation({ scheduleService }),
    ...createScheduleValidation({ availabilityService }),
    body('in_person_visit').optional().isBoolean().withMessage('in_person_visit should be boolean'),
    body('address_id')
        .if(body('in_person_visit').equals('true'))
        .exists({ values: 'falsy' })
        .withMessage('address_id is required when in_person_visit is true')
        .isInt()
        .withMessage('address_id should be integer')
        .custom(async (value, { req }) => {
            const address = await database.models.UserAddresses.findOne({
                where: {
                    id: value,
                    user_id: req.user.id,
                },
            });

            if (!address) {
                throw new Error('Address does not exist or does not belong to user');
            }

            return true;
        })
        .if(body('in_person_visit').not().equals('true'))
        .customSanitizer(() => undefined),
];
