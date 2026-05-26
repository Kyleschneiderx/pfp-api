import BaseResource from './base-resource.js';
import UserAddressResource from './user-address-resource.js';
import UserProfileResource from './user-profile-resource.js';
import * as dateFns from 'date-fns';

export default class ScheduleResource extends BaseResource {
    toJSON() {
        const currentYear = new Date().getFullYear();
        const address = this.resource.user?.addresses?.[0];
        const distanceKm = this.resource.distance_km || this.resource.dataValues?.distance_km || this.resource.get?.('distance_km');

        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            distance_km: distanceKm == null ? null : Number(distanceKm),
            user_profile: this.when(this.resource.user_profile, new UserProfileResource(this.resource.user_profile), null),
            description: this.resource.description,
            timezone: this.resource.timezone,
            availabilities: this.resource.availabilities,
            is_active: this.resource.is_active,
            address: this.when(address, new UserAddressResource(address), null),
            date_start: this.resource.date_start ? `${currentYear}-${dateFns.format(new Date(this.resource.date_start), 'MM-dd')}` : null,
            date_end: this.resource.date_end ? `${currentYear}-${dateFns.format(new Date(this.resource.date_end), 'MM-dd')}` : null,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
