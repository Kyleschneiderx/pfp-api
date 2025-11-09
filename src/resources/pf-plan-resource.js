import Helper from '../utils/helper.js';
import BaseResource from './base-resource.js';
import ContentCategoryResource from './content-category-resource.js';
import PfPlanDailyResource from './pf-plan-daily-resource.js';

export default class PfPlanResource extends BaseResource {
    toJSON() {
        this.resource.photo = Helper.generateAssetUrl(this.resource.photo);

        return {
            id: this.resource.id,
            name: this.resource.name,
            description: this.resource.description,
            content: this.resource.content,
            user_id: this.resource.user_id,
            is_custom: this.resource.is_custom,
            is_premium: this.resource.is_premium,
            photo: this.resource.photo,
            status_id: this.resource.status_id,
            status: this.when(this.resource.status, this.resource.status, null),
            // is_favorite: this.when(this.resource.user_favorite_workouts?.length, !!this.resource.user_favorite_workouts, false),
            // workout_exercises: this.when(this.resource.workout_exercises, WorkoutExerciseResource.collection(this.resource.workout_exercises), null),
            pf_plan_dailies: this.when(this.resource.pf_plan_dailies, PfPlanDailyResource.collection(this.resource.pf_plan_dailies), null),
            categories: this.when(this.resource.categories, ContentCategoryResource.collection(this.resource.categories)),
            is_archived: this.resource.is_archived,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
