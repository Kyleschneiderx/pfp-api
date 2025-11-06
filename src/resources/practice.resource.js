import Helper from '../utils/helper.js';
import BaseResource from './base-resource.js';
import UserResource from './user-profile-resource.js';

export default class PracticeResource extends BaseResource {
    toJSON() {
        this.resource.photo = Helper.generateAssetUrl(this.resource.photo);

        return {
            id: this.resource.id,
            name: this.resource.name,
            bio: this.resource.bio,
            npi: this.resource.npi,
            license: this.resource.license,
            photo: this.resource.photo,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
