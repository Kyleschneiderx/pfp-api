import BaseResource from './base-resource.js';
import PromoCodeResource from './promo-code-resource.js';

export default class UserPromoCodeResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            promo_code_id: this.resource.promo_code_id,
            promo_code: this.when(this.resource.promo_code, new PromoCodeResource(this.resource.promo_code), null),
            percent_off: this.resource.percent_off,
            expires_at: this.resource.expires_at,
            claimed_at: this.resource.claimed_at,
            is_user_upgradable: this.resource.is_user_upgradable,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
