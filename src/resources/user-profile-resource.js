import Helper from '../utils/helper.js';
import BaseResource from './base-resource.js';
import UserAddressResource from './user-address-resource.js';

export default class UserProfileResource extends BaseResource {
    toJSON() {
        const photo = Helper.generatePublicAssetUrl(this.resource.photo);

        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            name: this.resource.name,
            contact_number: this.resource.contact_number,
            birthdate: this.resource.birthdate,
            description: this.resource.description,
            npi: this.resource.npi,
            license: this.resource.license,
            photo: photo,
            addresses: this.when(Array.isArray(this.resource.addresses), UserAddressResource.collection(this.resource.addresses)),
            settings: this.when(this.resource.settings !== undefined, this.resource.settings),
            is_pregnant: this.resource.is_pregnant,
            trimester: this.resource.trimester,
            given_birth_last_six_months: this.resource.given_birth_last_six_months,
            months_postpartum: this.resource.months_postpartum,
            gender: this.resource.gender,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
