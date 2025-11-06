import BaseResource from './base-resource.js';

export default class ExerciseCategoryResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            value: this.resource.value,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
