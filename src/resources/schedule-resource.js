import BaseResource from './base-resource.js';
import UserProfileResource from './user-profile-resource.js';

export default class ScheduleResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            user_profile: this.when(this.resource.user_profile, new UserProfileResource(this.resource.user_profile), null),
            description: this.resource.description,
            timezone: this.resource.timezone,
            availabilities: this.resource.availabilities,
            is_active: this.resource.is_active,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
