import BaseResource from './base-resource.js';

export default class PromoCodeResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            code: this.resource.code,
            times_to_claim: this.resource.times_to_claim,
            total_claimed: this.resource.total_claimed,
            voucher_to_generate: this.resource.voucher_to_generate,
            percent_off: this.resource.percent_off,
            expires_at: this.resource.expires_at,
            is_user_upgradable: this.resource.is_user_upgradable,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
