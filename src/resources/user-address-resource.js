import BaseResource from './base-resource.js';

export default class UserAddressResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            line1: this.resource.line1,
            line2: this.resource.line2 ?? undefined,
            city: this.resource.city,
            state: this.resource.state,
            postal_code: this.resource.postal_code,
            country: this.resource.country,
            latitude: this.resource.latitude == null ? undefined : Number(this.resource.latitude),
            longitude: this.resource.longitude == null ? undefined : Number(this.resource.longitude),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
