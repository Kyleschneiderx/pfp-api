import { body, param } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default ({ accountService, password }) => {
    let user;

    const rules = [
        param('user')
            .customSanitizer(async (value, { req }) => {
                user = await accountService.get({ id: req.params.user });

                return value;
            })
            .custom((value) => true),
    ];

    rules.push(
        body('old_password')
            .trim()
            .if(body('old_password').custom((value, { req }) => req.auth.user_id === user.id))
            .exists({ value: 'falsy' })
            .withMessage('Old password is required.')
            .isString()
            .withMessage('Old password should be string.')
            .custom((value, { req }) => {
                if (!password.verify(value, user.password)) {
                    throw new Error('Incorrect old password.');
                }
                return true;
            }),
    );

    rules.push(...commonValidation.passwordValidation({ isReset: false, password }));

    return rules;
};
