import BaseResource from './base-resource.js';
import EducationResource from './education-resource.js';
import ExerciseResource from './exercise-resource.js';

export default class PfPlanDailyContentResource extends BaseResource {
    toJSON() {
        if (this.resource.exercise) {
            this.resource.exercise.sets = this.resource.sets;
            this.resource.exercise.reps = this.resource.reps;
            this.resource.exercise.hold = this.resource.hold;
            this.resource.exercise.rest = this.resource.rest;
        }

        return {
            id: this.resource.id,
            name: this.resource.name,
            day: this.resource.day,
            arrangement: this.resource.arrangement,
            exercise_id: this.resource.exercise_id,
            exercise: this.when(this.resource.exercise, new ExerciseResource(this.resource.exercise), null),
            education_id: this.resource.education_id,
            education: this.when(this.resource.education, new EducationResource(this.resource.education), null),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
