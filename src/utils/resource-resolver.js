import { validate as validateUuid } from 'uuid';
import { Sequelize } from 'sequelize';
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

    async _findResource(model, value, options) {
        let resource = null;
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
            resource = await model.findOne({ where: value, ...options });
        } else {
            resource = await model.findByPk(value, options);
        }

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

        const resource = await this._findResource(this.database.models.PfPlans, fieldValue, { paranoid: false });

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

    async promoCode(req) {
        const fieldValue = this._extractFieldValue(req, 'promoCode');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.PromoCodes, fieldValue);

        return ['promoCode', resource];
    }

    async exerciseCategory(req) {
        const fieldValue = this._extractFieldValue(req, 'exerciseCategory');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.ExerciseCategories, fieldValue);

        return ['exerciseCategory', resource];
    }

    async contentCategory(req) {
        const fieldValue = this._extractFieldValue(req, 'contentCategory');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.SurveyQuestionGroups, fieldValue);

        return ['contentCategory', resource];
    }

    async meeting(req) {
        const fieldValue = this._extractFieldValue(req, 'meeting');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Meetings, {
            ...(validateUuid(fieldValue) ? { slug: fieldValue } : { id: fieldValue }),
        });

        return ['meeting', resource];
    }

    async schedule(req) {
        const fieldValue = this._extractFieldValue(req, 'schedule');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Schedules, fieldValue);

        return ['schedule', resource];
    }

    async notification(req) {
        const fieldValue = this._extractFieldValue(req, 'notification');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.Notifications, fieldValue);

        return ['notification', resource];
    }

    async bladderDiary(req) {
        const fieldValue = this._extractFieldValue(req, 'bladderDiary');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.BladderDiaryEntries, fieldValue);

        return ['bladderDiary', resource];
    }

    async bowelDiary(req) {
        const fieldValue = this._extractFieldValue(req, 'bowelDiary');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.BowelDiaryEntries, fieldValue);

        return ['bowelDiary', resource];
    }

    async customForm(req) {
        const fieldValue = this._extractFieldValue(req, 'customForm');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.CustomForms, fieldValue);

        return ['customForm', resource];
    }

    async address(req) {
        const fieldValue = this._extractFieldValue(req, 'address');

        if (!fieldValue) return null;

        const resource = await this._findResource(this.database.models.UserAddresses, fieldValue, { paranoid: false });

        return ['address', resource];
    }
}
