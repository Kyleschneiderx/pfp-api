import { query } from 'express-validator';
import * as commonValidation from '../common/index.js';

export default () => [
    ...commonValidation.paginationValidation(),
    query('meeting_date').optional().isDate().withMessage('Invalid meeting date').trim(),
];
