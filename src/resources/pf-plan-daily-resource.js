import BaseResource from './base-resource.js';
import PfPlanDailyContentResource from './pf-plan-daily-content-resource.js';

export default class PfPlanDailyResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            name: this.resource.name,
            day: this.resource.day,
            contents: this.when(
                this.resource.pf_plan_daily_contents,
                PfPlanDailyContentResource.collection(this.resource.pf_plan_daily_contents),
                null,
            ),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
