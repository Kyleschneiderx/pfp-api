import { body } from 'express-validator';

export default (container) => [
    body('user_id')
        .exists({ values: 'falsy' })
        .withMessage('User id is required.')
        .customSanitizer((value) => Number(value))
        .custom(async (value) => {
            if (!(await container.userService.isUserExistByUserId(value))) {
                throw new Error('User does not exist.');
            }
        }),
    body('bladder_diary_enabled').optional().isBoolean().withMessage('Bladder diary enabled must be a boolean').toBoolean(),
    body('bowel_diary_enabled').optional().isBoolean().withMessage('Bowel diary enabled must be a boolean').toBoolean(),
];
