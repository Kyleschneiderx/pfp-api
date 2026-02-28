import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import { Sequelize } from 'sequelize';

export default ({ database }) => [
    body('code')
        .optional()
        .trim()
        .if(body('code').not().isEmpty())
        .isString()
        .withMessage('Code should be string.')
        .matches(/^[a-zA-Z0-9-]+$/)
        .withMessage('Code should only contain letters, numbers, and hyphens.')
        .isLength({ max: 14 })
        .withMessage('Code should not exceed 14 characters.')
        .custom(async (value, { req }) => {
            if (await database.models.PromoCodes.count({ where: { code: value, id: { [Sequelize.Op.ne]: req.params.promoCode } } })) {
                throw new Error('Code already exists.');
            }

            return true;
        }),
    body('is_user_upgradable')
        .optional()
        .isBoolean()
        .withMessage('is_user_upgradable must be a boolean')
        .custom((value, { req }) => {
            if (typeof value === 'string') {
                req.body.is_user_upgradable = value === 'true';
            }
            return true;
        }),
    body('expires_at')
        .optional()
        .if(body('expires_at').not().isEmpty())
        .isDate()
        .withMessage('Expiration should be a valid date.')
        .isISO8601()
        .withMessage('Invalid date format.')
        .custom(async (value) => {
            const today = new Date();

            if (dateFns.isBefore(value, today)) {
                throw new Error('Expiration should be later than today');
            }
        }),
];
