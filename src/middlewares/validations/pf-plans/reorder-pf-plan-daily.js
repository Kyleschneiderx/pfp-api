import { body } from 'express-validator';

export default () => [
    body('day')
        .exists({ values: 'falsy' })
        .withMessage('Day is required.')
        .customSanitizer((value) => Number(value))
        .isInt({ gt: 0 })
        .withMessage('Day should be a positive integer.'),
];
