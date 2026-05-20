import Helper from '../utils/helper.js';
import BaseResource from './base-resource.js';
import ExerciseCategoryResource from './exercise-category-resource.js';

export default class ExerciseResource extends BaseResource {
    toJSON() {
        this.resource.photo = Helper.generateAssetUrl(this.resource.photo);

        this.resource.video = Helper.generateAssetUrl(this.resource.video);

        return {
            id: this.resource.id,
            provider_id: this.resource.provider_id ?? null,
            name: this.resource.name,
            sets: this.resource.sets,
            reps: this.resource.reps,
            hold: this.resource.hold ?? 0,
            rest: this.resource.rest,
            category_id: this.resource.category_id,
            exercise_category: this.when(this.resource.exercise_category, new ExerciseCategoryResource(this.resource.exercise_category)),
            description: this.resource.description,
            how_to: this.resource.how_to,
            photo: this.resource.photo,
            video: this.resource.video,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
