import * as commonValidation from '../common/index.js';
import { query } from 'express-validator';

function hasLocationValue(value) {
    return value !== undefined && value !== null && value !== '';
}

export default () => [
    ...commonValidation.paginationValidation(),
    query('latitude')
        .optional()
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude should be between -90 and 90.')
        .bail()
        .custom((value, { req }) => {
            if (!hasLocationValue(req.query.longitude)) {
                throw new Error('Longitude is required when latitude is provided.');
            }

            return true;
        })
        .toFloat(),
    query('longitude')
        .optional()
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude should be between -180 and 180.')
        .bail()
        .custom((value, { req }) => {
            if (!hasLocationValue(req.query.latitude)) {
                throw new Error('Latitude is required when longitude is provided.');
            }

            return true;
        })
        .toFloat(),
];
