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

        if (!resource) throw new exceptions.NotFound('No record found');

        return resource;
    }

    async user(req) {
        const fieldValue = this._extractFieldValue(req, 'user');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Users, fieldValue);

        return ['user', resource];
    }

    async exercise(req) {
        const fieldValue = this._extractFieldValue(req, 'exercise');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Exercises, fieldValue);

        return ['exercise', resource];
    }

    async practice(req) {
        const fieldValue = this._extractFieldValue(req, 'practice');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Practices, fieldValue);

        return ['practice', resource];
    }

    async workout(req) {
        const fieldValue = this._extractFieldValue(req, 'workout');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Workouts, fieldValue);

        return ['workout', resource];
    }

    async pfPlan(req) {
        const fieldValue = this._extractFieldValue(req, 'pfPlan');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.PfPlans, fieldValue);

        return ['pfPlan', resource];
    }

    async education(req) {
        const fieldValue = this._extractFieldValue(req, 'education');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Educations, fieldValue);

        return ['education', resource];
    }

    async permission(req) {
        const fieldValue = this._extractFieldValue(req, 'permission');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Permissions, fieldValue);

        return ['permission', resource];
    }
}
