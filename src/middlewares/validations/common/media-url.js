import { body } from 'express-validator';

export default () =>
    body('media_url')
        .trim()
        .optional()
        .isString()
        .withMessage('Media URL should be string.')
        .if(body('media_url').notEmpty())
        .isURL()
        .withMessage('Media URL should be URL.');
