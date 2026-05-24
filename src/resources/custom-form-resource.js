import BaseResource from './base-resource.js';

export default class CustomFormResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            provider_id: this.resource.provider_id ?? null,
            name: this.resource.name,
            identifier: this.resource.identifier,
            version: this.resource.version,
            schema: this.resource.schema,
            has_answer: this.resource.has_answer,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
