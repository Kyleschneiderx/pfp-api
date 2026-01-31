import BaseResource from './base-resource.js';

export default class BladderDiaryResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            user_id: this.resource.user_id,
            diary_date: this.resource.diary_date,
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
            pads_used: this.resource.pads_used ?? 0,
            diapers_used: this.resource.diapers_used ?? 0,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
