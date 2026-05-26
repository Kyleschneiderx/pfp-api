import BaseResource from './base-resource.js';
import ScheduleResource from './schedule-resource.js';
import UserAddressResource from './user-address-resource.js';
import UserProfileResource from './user-profile-resource.js';

export default class MeetingResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            user_profile: this.when(this.resource.user_profile, new UserProfileResource(this.resource.user_profile), null),
            schedule_id: this.resource.schedule_id,
            schedule: this.when(this.resource.schedule, new ScheduleResource(this.resource.schedule), null),
            slug: this.resource.slug,
            duration: this.resource.duration,
            timezone: this.resource.timezone,
            stripe_price_id: this.resource.stripe_price_id,
            stripe_coupon_id: this.resource.stripe_coupon_id,
            benefit_id: this.resource.benefit_id,
            has_patient_entered: this.resource.has_patient_entered,
            transaction_id: this.resource.transaction_id,
            chime_meeting_id: this.resource.chime_meeting_id,
            chime_media_pipeline_id: this.resource.chime_media_pipeline_id,
            chime_media_pipeline_stop_failed_at: this.resource.chime_media_pipeline_stop_failed_at,
            transcription: this.resource.transcription,
            transcription_pending: this.resource.transcription_pending,
            soap_notes: this.resource.soap_notes,
            cancel_note: this.resource.cancel_note,
            status_id: this.resource.status_id,
            status: this.when(this.resource.status, this.resource.status, null),
            in_person_visit: this.resource.in_person_visit,
            address_id: this.resource.address_id,
            address: this.when(this.resource.address, new UserAddressResource(this.resource.address), null),
            starts_at: this.resource.starts_at,
            ends_at: this.resource.ends_at,
            canceled_at: this.resource.canceled_at,
            completed_at: this.resource.completed_at,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
