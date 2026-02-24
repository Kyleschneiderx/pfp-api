import * as dateFns from 'date-fns';
import { DATE_FORMAT } from '../constants/index.js';
import BaseResource from './base-resource.js';
import PfPlanDailyContentResource from './pf-plan-daily-content-resource.js';
import CustomFormResource from './custom-form-resource.js';

export default class PfPlanDailyResource extends BaseResource {
    toJSON() {
        const currentDate = new Date();

        const dayDifference = this.resource.start_at
            ? dateFns.differenceInDays(dateFns.format(currentDate, DATE_FORMAT), dateFns.format(this.resource.start_at, DATE_FORMAT))
            : null;

        const defaultDayProgress =
            dayDifference < this.resource.day
                ? null
                : {
                      has_skip: false,
                      is_fulfilled: false,
                  };

        return {
            id: this.resource.id,
            name: this.resource.name,
            day: this.resource.day,
            contents: this.when(
                this.resource.pf_plan_daily_contents?.length,
                () => {
                    this.resource.pf_plan_daily_contents = this.resource.pf_plan_daily_contents?.map((r) => {
                        r.start_at = this.resource.start_at;
                        r.day = this.resource.day;
                        return r;
                    });

                    return PfPlanDailyContentResource.collection(this.resource.pf_plan_daily_contents);
                },
                null,
            ),
            custom_forms: this.when(
                (this.resource.custom_forms?.length ?? 0) > 0,
                () => {
                    return CustomFormResource.collection(
                        this.resource.custom_forms?.map((r) => {
                            const userFormAnswer = this.resource.user_form_answers?.find(
                                (userFormAnswer) => userFormAnswer.pf_plan_daily_id === this.resource.id,
                            );

                            r.has_answer = this.when(userFormAnswer, true, false);

                            return new CustomFormResource(r).toJSON();
                        }),
                    );
                },
                null,
            ),
            day_progress: this.when(
                this.resource.user_pf_plan_progress,
                () => ({
                    has_skip: this.resource.user_pf_plan_progress?.has_skip,
                    is_fulfilled: this.resource.user_pf_plan_progress?.is_fulfilled,
                }),
                defaultDayProgress,
            ),
            requires_pfdi_update: this.resource.requires_pfdi_update || false,
            has_pfdi_answer: Boolean(this.resource.user_survey_question_answers) || false,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
