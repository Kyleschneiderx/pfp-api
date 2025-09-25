import { query } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default () => [
    ...commonValidation.paginationValidation(),
    query('meeting_date')
        .custom((value) => console.log(value, 'test'))
        .optional({ values: 'falsy' })
        .isDate()
        .withMessage('Invalid meeting date')
        .trim(),
];
