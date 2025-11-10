export default class BaseResource {
    constructor(resource) {
        this.resource = resource;
    }

    toJSON() {
        // This is intentional
    }

    static collection(resources) {
        if (!resources) return [];

        return resources.map((resource) => new this(resource).toJSON());
    }

    when(condition, value, fallback = undefined) {
        if (typeof value === 'function') {
            value = value();
        }

        if (typeof fallback === 'function') {
            fallback = fallback();
        }

        return condition ? value : fallback;
    }
}
