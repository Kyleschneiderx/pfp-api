import { body } from 'express-validator';

export default ({ helper }) => [
    body('line1').optional().isString().withMessage('Address line 1 must be a string.').bail().isLength({ max: 255 }).withMessage('Address line 1 must be at most 255 characters.'),
    body('line2').optional().isString().withMessage('Address line 2 must be a string.').bail().isLength({ max: 255 }).withMessage('Address line 2 must be at most 255 characters.'),
    body('city').optional().isString().withMessage('City must be a string.').bail().isLength({ max: 150 }).withMessage('City must be at most 150 characters.'),
    body('state').optional().isString().withMessage('State must be a string.').bail().isLength({ max: 150 }).withMessage('State must be at most 150 characters.'),
    body('postal_code').optional().isString().withMessage('Postal code must be a string.').bail().isLength({ max: 50 }).withMessage('Postal code must be at most 50 characters.'),
    body('country').optional().isString().withMessage('Country must be a string.').bail().isLength({ max: 150 }).withMessage('Country must be at most 150 characters.'),
    body('latitude').optional((value) => {
        if (value === undefined || value === null) return true;
        const parsed = Number(value);
        if (Number.isNaN(parsed) || parsed < -90 || parsed > 90) {
            throw new Error('Latitude must be between -90 and 90.');
        }
        return true;
    }),
    body('longitude').optional((value) => {
        if (value === undefined || value === null) return true;
        const parsed = Number(value);
        if (Number.isNaN(parsed) || parsed < -180 || parsed > 180) {
            throw new Error('Longitude must be between -180 and 180.');
        }
        return true;
    }),
    body(['latitude', 'longitude']).custom((_, { req }) => {
        const hasLat = req.body.latitude !== undefined && req.body.latitude !== null;
        const hasLon = req.body.longitude !== undefined && req.body.longitude !== null;
        if (hasLat !== hasLon) {
            throw new Error('Latitude and longitude must be provided together.');
        }
        return true;
    }),
];
