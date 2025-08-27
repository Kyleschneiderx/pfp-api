import { body } from 'express-validator';

export default () => [
    body('title').exists({ value: 'falsy' }).withMessage('Title is required.').isLength({ min: 1 }).withMessage('Title should not be empty').trim(),
    body('description')
        .exists({ value: 'falsy' })
        .withMessage('Description is required.')
        .isLength({ min: 1 })
        .withMessage('Description should not be empty')
        .trim(),
];
