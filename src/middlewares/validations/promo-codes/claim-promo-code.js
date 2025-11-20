import * as dateFns from 'date-fns';
import { body } from 'express-validator';
import * as commonValidation from '../common/index.js';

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

            if (promoCode.expires_at && !dateFns.isBefore(new Date(), promoCode.expires_at)) {
                throw new Error('Promo code has expired.');
            }

            const lastClaimBatch = await database.models.UserPromoCodes.findOne({
                where: { promo_code_id: promoCode.id, user_id: req.auth.user_id },
                order: [['claim_batch', 'DESC']],
            });

            if ((lastClaimBatch?.claim_batch ?? 0) >= promoCode.times_to_claim) {
                throw new Error('Promo code has already been claimed.');
            }

            return true;
        }),
];
