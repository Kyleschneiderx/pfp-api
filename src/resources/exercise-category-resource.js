import BaseResource from './base-resource.js';

export default class ExerciseCategoryResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            value: this.resource.value,
        };
    }
}
