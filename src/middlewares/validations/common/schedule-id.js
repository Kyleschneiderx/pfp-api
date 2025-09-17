import { param, body } from 'express-validator';

export default ({ scheduleService, field = 'id', isBody = false, isRequired = true }) => {
    let rule = param(field);

    if (isBody) rule = body(field);

    if (isRequired) {
        rule.exists({ values: 'falsy' });
    } else {
        rule.optional().notEmpty();
    }

    rule.withMessage('Schedule id is required.')
        .customSanitizer((value) => Number(value))
        .custom(async (value) => {
            if (!(await scheduleService.isScheduleExistById(value))) {
                throw new Error('Schedule does not exist.');
            }
        });

    return rule;
};
