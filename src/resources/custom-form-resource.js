import BaseResource from './base-resource.js';

export default class CustomFormResource extends BaseResource {
    toJSON() {
        return {
            id: this.resource.id,
            identifier: this.resource.identifier,
            version: this.resource.version,
            name: this.resource.name,
            schema: this.resource.schema,
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
