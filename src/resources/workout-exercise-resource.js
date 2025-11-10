import BaseResource from './base-resource.js';
import ExerciseResource from './exercise-resource.js';

export default class WorkoutExerciseResource extends BaseResource {
    toJSON() {
        delete this.resource.exercise.dataValues.sets;
        delete this.resource.exercise.dataValues.reps;
        delete this.resource.exercise.dataValues.hold;
        delete this.resource.exercise.dataValues.rest;

        return {
            id: this.resource.id,
            sets: this.resource.sets,
            reps: this.resource.reps,
            hold: this.resource.hold,
            rest: this.resource.rest,
            arrangement: this.resource.arrangement,
            exercise: this.when(this.resource.exercise, new ExerciseResource(this.resource.exercise), null),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
