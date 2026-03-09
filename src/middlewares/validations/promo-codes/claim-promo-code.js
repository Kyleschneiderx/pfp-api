import * as dateFns from 'date-fns';
import { body } from 'express-validator';

export default ({ database }) => [
    body('code')
        .trim()
        .exists({ value: 'falsy' })
        .withMessage('Code is required.')
        .custom(async (value, { req }) => {
            const promoCode = await database.models.PromoCodes.findOne({ where: { code: value } });
            if (!promoCode) {
                throw new Error('Code does not exists.');
            }

            if (promoCode.times_to_claim > 0 && promoCode.total_claimed >= promoCode.times_to_claim) {
                throw new Error('Promo code has already been claimed.');
            }

            if (promoCode.expires_at && !dateFns.isBefore(new Date(), promoCode.expires_at)) {
                throw new Error('Promo code has expired.');
            }

            if (await database.models.UserPromoCodes.count({ where: { promo_code_id: promoCode.id, user_id: req.auth.user_id } })) {
                throw new Error('You have already claimed this promo code.');
            }

            return true;
        }),
];
