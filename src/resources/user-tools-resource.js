import BaseResource from './base-resource.js';

export default class UserToolsResource extends BaseResource {
    toJSON() {
        return {
            user_id: this.resource.user_id,
            bladder_diary_enabled: this.resource.bladder_diary_enabled ?? false,
            bowel_diary_enabled: this.resource.bowel_diary_enabled ?? false,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
