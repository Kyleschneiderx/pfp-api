import { query } from 'express-validator';

export default () => [query('is_own').optional().isBoolean().withMessage('Is own should be boolean.').toBoolean()];
