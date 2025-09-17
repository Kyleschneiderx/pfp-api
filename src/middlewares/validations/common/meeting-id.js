import { param, body } from 'express-validator';

export default ({ meetingService, field = 'id', isBody = false, isRequired = true }) => {
    let rule = param(field);

    if (isBody) rule = body(field);

    if (isRequired) {
        rule.exists({ values: 'falsy' });
    } else {
        rule.optional().notEmpty();
    }

    rule.withMessage('Meeting id is required.')
        .customSanitizer((value) => Number(value))
        .custom(async (value) => {
            if (!(await meetingService.isMeetingExistById(value))) {
                throw new Error('Meeting does not exist.');
            }
        });

    return rule;
};
