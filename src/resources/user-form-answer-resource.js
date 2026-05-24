import BaseResource from './base-resource.js';
import CustomFormResource from './custom-form-resource.js';
import PfPlanResource from './pf-plan-resource.js';

export default class UserFormAnswerResource extends BaseResource {
    toJSON() {
        const { user_id, user_pf_plan_id, pf_plan_daily_id, custom_form_id, questions, answers, encrypt_meta, created_at, updated_at } =
            this.resource;
        const { custom_form: customForm, user_pf_plan: userPfPlan, pf_plan_daily: pfPlanDaily } = this.resource;

        return {
            id: this.resource.id,
            user_id,
            user_pf_plan_id,
            pf_plan_daily_id,
            custom_form_id,
            questions,
            answers,
            encrypt_meta,
            created_at,
            updated_at,
            custom_form: customForm ? new CustomFormResource(customForm).toJSON() : null,
            pf_plan: userPfPlan?.pf_plan ? new PfPlanResource(userPfPlan.pf_plan).toJSON() : null,
            pf_plan_daily: pfPlanDaily
                ? {
                      id: pfPlanDaily.id,
                      name: pfPlanDaily.name,
                      day: pfPlanDaily.day,
                      pf_plan_id: pfPlanDaily.pf_plan_id,
                  }
                : null,
        };
    }
}
