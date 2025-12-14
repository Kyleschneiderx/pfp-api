import BaseResource from './base-resource.js';
import UserProfileResource from './user-profile-resource.js';

export default class UserResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            email: this.resource.email,
            type_id: this.resource.type_id,
            user_type: this.resource.user_type,
            account_type_id: this.resource.account_type_id,
            account_type: this.resource.account_type,
            roles: this.resource.roles?.map((role) => role.role_id),
            status_id: this.resource.status_id,
            status: this.resource.status,
            stripe_id: this.resource.stripe_id,
            last_login_at: this.resource.last_login_at,
            has_answered_survey: this.resource.has_answered_survey ?? !!this.resource.user_survey,
            has_joined_waitlist: !!this.resource?.waitlist,
            provider_id: this.resource.provider_id,
            can_invite: this.resource.can_invite,
            verified_at: this.resource.verified_at,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
            user_profile: this.when(this.resource.user_profile, new UserProfileResource(this.resource.user_profile)),
        };
    }
}
