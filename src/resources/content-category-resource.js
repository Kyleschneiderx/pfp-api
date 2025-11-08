import BaseResource from './base-resource.js';

export default class ContentCategoryResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            value: this.resource.value,
            description: this.resource.description,
        };
    }
}
