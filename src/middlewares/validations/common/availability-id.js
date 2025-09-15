import { param, body } from 'express-validator';

export default ({ availabilityService, field = 'id', isBody = false, isRequired = true }) => {
    let rule = param(field);

    if (isBody) rule = body(field);

    if (isRequired) {
        rule.exists({ values: 'falsy' });
    } else {
        rule.optional().notEmpty();
    }

    rule.withMessage('Availability id is required.')
        .customSanitizer((value) => Number(value))
        .custom(async (value) => {
            if (!(await availabilityService.isAvailabilityExistById(value))) {
                throw new Error('Availability does not exist.');
            }
        });

    return rule;
};
