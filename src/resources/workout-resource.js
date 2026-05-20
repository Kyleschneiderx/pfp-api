import Helper from '../utils/helper.js';
import BaseResource from './base-resource.js';
import WorkoutExerciseResource from './workout-exercise-resource.js';

export default class WorkoutResource extends BaseResource {
    toJSON() {
        this.resource.photo = Helper.generateAssetUrl(this.resource.photo);

        return {
            id: this.resource.id,
            provider_id: this.resource.provider_id ?? null,
            name: this.resource.name,
            description: this.resource.description,
            is_premium: this.resource.is_premium,
            photo: this.resource.photo,
            status_id: this.resource.status_id,
            status: this.when(this.resource.status, this.resource.status, null),
            is_favorite: this.when(this.resource.user_favorite_workouts?.length, this.resource.user_favorite_workouts?.[0]?.is_favorite, false),
            workout_exercises: this.when(this.resource.workout_exercises, WorkoutExerciseResource.collection(this.resource.workout_exercises), null),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
