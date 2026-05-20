import { Op } from 'sequelize';
import { v7 as uuidv7 } from 'uuid';
import * as exceptions from '../exceptions/index.js';

function ensureQuestionIds(schema) {
    if (!schema || typeof schema !== 'object') return schema;
    const out = { ...schema };
    if (Array.isArray(out.fields)) {
        out.fields = out.fields.map((field) => {
            const item = typeof field === 'object' && field !== null ? { ...field } : field;
            if (item && typeof item === 'object' && !item.id) {
                item.id = `${uuidv7()}`;
            }
            if (item && typeof item === 'object' && Array.isArray(item.fields)) {
                item.fields = item.fields.map((nested) => {
                    const n = typeof nested === 'object' && nested !== null ? { ...nested } : nested;
                    if (n && typeof n === 'object' && !n.id) {
                        n.id = `${uuidv7()}`;
                    }
                    return n;
                });
            }
            return item;
        });
    }
    return out;
}

export default class CustomFormService {
    constructor({ logger, database, queryBuilder, helper, customFilter }) {
        this.database = database;
        this.logger = logger;
        this.queryBuilder = queryBuilder;
        this.helper = helper;
        this.customFilter = customFilter;
    }

    async create(data) {
        const t = await this.database.transaction();
        try {
            const identifier = uuidv7();
            const schema = ensureQuestionIds(data.schema);
            const customForm = await this.database.models.CustomForms.create(
                {
                    identifier,
                    name: data.name ?? null,
                    schema,
                    version: 1,
                    provider_id: data.provider_id ?? null,
                },
                { transaction: t },
            );
            await t.commit();
            return customForm;
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to create custom form', error);
        }
    }

    async update(customForm, data) {
        const t = await this.database.transaction();
        try {
            const updatePayload = {};
            if (data.name !== undefined) updatePayload.name = data.name;
            if (data.schema !== undefined) {
                updatePayload.schema = ensureQuestionIds(data.schema);
                updatePayload.version = customForm.version + 1;
            }
            await customForm.update(updatePayload, { transaction: t });
            await t.commit();
            return customForm;
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to update custom form', error);
        }
    }

    async getByPk(id) {
        const customForm = await this.database.models.CustomForms.findByPk(id);
        if (!customForm) throw new exceptions.NotFound('No record found');
        return customForm;
    }

    async remove(customForm) {
        const t = await this.database.transaction();
        try {
            await customForm.destroy({ transaction: t });
            await t.commit();
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to remove custom form', error);
        }
    }

    async list(filter) {
        const builder = this.queryBuilder.init(filter);
        try {
            const list = builder.paginateResult(
                await this.database.models.CustomForms.findAndCountAll({
                    ...builder.allowedPaginate(),
                    where: {
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter({ field: 'identifier', op: 'substring' }),
                        ...builder.allowedSearch(['identifier', 'name']),
                        ...this.customFilter.providerScope(filter.auth),
                        ...(filter.is_own !== undefined ? { provider_id: filter.is_own ? { [Op.ne]: null } : null } : {}),
                    },
                    ...builder.allowedSort(['id', 'identifier', 'name', 'version', 'created_at']),
                }),
            );
            return list;
        } catch (error) {
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to list custom forms', error);
        }
    }
}
