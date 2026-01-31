import BaseResource from './base-resource.js';

export default class BowelDiaryResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            diary_date: this.resource.diary_date,
            woke_up_at: this.resource.woke_up_at ?? null,
            went_to_sleep_at: this.resource.went_to_sleep_at ?? null,
            time_slots:
                Array.isArray(this.resource.time_slots)
                    ? this.resource.time_slots
                    : typeof this.resource.time_slots === 'string'
                      ? (() => {
                            try {
                                return JSON.parse(this.resource.time_slots);
                            } catch {
                                return [];
                            }
                        })()
                      : [],
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
