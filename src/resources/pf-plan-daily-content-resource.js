import * as dateFns from 'date-fns';
import BaseResource from './base-resource.js';
import EducationResource from './education-resource.js';
import ExerciseResource from './exercise-resource.js';
import { DATE_FORMAT } from '../constants/index.js';

export default class PfPlanDailyContentResource extends BaseResource {
    toJSON() {
        if (this.resource.exercise) {
            this.resource.exercise.sets = this.resource.sets;
            this.resource.exercise.reps = this.resource.reps;
            this.resource.exercise.hold = this.resource.hold;
            this.resource.exercise.rest = this.resource.rest;
        }

        const currentDate = new Date();

        const dayDifference = this.resource.start_at
            ? dateFns.differenceInDays(dateFns.format(currentDate, DATE_FORMAT), dateFns.format(this.resource.start_at, DATE_FORMAT))
            : null;

        const defaultContentProgress =
            dayDifference < this.resource.day
                ? null
                : {
                      is_skip: false,
                      is_fulfilled: false,
                  };

        return {
            id: this.resource.id,
            name: this.resource.name,
            day: this.resource.day,
            arrangement: this.resource.arrangement,
            exercise_id: this.resource.exercise_id,
            exercise: this.when(this.resource.exercise, new ExerciseResource(this.resource.exercise), null),
            education_id: this.resource.education_id,
            education: this.when(this.resource.education, new EducationResource(this.resource.education), null),
            content_progress: this.when(
                this.resource.user_pf_plan_daily_progress?.length,
                () => ({
                    is_skip: this.resource.user_pf_plan_daily_progress?.[0]?.is_skip,
                    is_fulfilled: this.resource.user_pf_plan_daily_progress?.[0]?.is_fulfilled,
                }),
                defaultContentProgress,
            ),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
