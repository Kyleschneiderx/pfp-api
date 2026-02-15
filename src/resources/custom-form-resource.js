import BaseResource from './base-resource.js';

export default class CustomFormResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            name: this.resource.name,
            schema: this.resource.schema,
            has_answer: this.resource.has_answer,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
