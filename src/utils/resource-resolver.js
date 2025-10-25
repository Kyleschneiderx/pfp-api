import * as exceptions from '../exceptions/index.js';

export default class ResourceResolver {
    constructor({ logger, database }) {
        this.database = database;
        this.logger = logger;
    }

    _extractFieldValue(req, field) {
        if (!Object.keys(req.params).includes(field) && !Object.keys(req.body).includes(field)) {
            return false;
        }

        return req.params?.[field] ?? req.body?.[field];
    }

    async _findResource(model, value) {
        const resource = await model.findByPk(value);

        if (!resource) throw new exceptions.NotFound('No recounrd found');

        return resource;
    }

    async user(req) {
        const fieldValue = this._extractFieldValue(req, 'user');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Users, fieldValue);

        return ['user', resource];
    }
}
