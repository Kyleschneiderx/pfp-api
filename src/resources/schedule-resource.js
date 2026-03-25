import BaseResource from './base-resource.js';
import UserProfileResource from './user-profile-resource.js';
import * as dateFns from 'date-fns';

export default class ScheduleResource extends BaseResource {
    toJSON() {
        const currentYear = new Date().getFullYear();
        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            user_profile: this.when(this.resource.user_profile, new UserProfileResource(this.resource.user_profile), null),
            description: this.resource.description,
            timezone: this.resource.timezone,
            availabilities: this.resource.availabilities,
            is_active: this.resource.is_active,
            date_start: this.resource.date_start ? `${currentYear}-${dateFns.format(new Date(this.resource.date_start), 'MM-dd')}` : null,
            date_end: this.resource.date_end ? `${currentYear}-${dateFns.format(new Date(this.resource.date_end), 'MM-dd')}` : null,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
