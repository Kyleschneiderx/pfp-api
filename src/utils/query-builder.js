import { Sequelize, Op } from 'sequelize';

export default class QueryBuilder {
    constructor(filter) {
        this.filter = filter;
    }

    static init(filter) {
        return new QueryBuilder(filter);
    }

    /**
     * Generate sequelize include using association alias or using callback for customizable include
     *
     * @param {string|[string, () => object]} includes
     * @returns {{include: any[]}}
     */
    allowedInclude(includes) {
        return {
            include:
                'include' in this.filter &&
                includes
                    .filter((i) => this.filter.include.includes(Array.isArray(i) ? i[0] : i))
                    .map((i) => (Array.isArray(i) ? { ...i[1](), association: i[0] } : { association: i })),
        };
    }

    /**
     * Generate where options/condtions
     *
     * @param {string|object} field
     * @param {string} field.field
     * @param {string=} field.column
     * @param {string=} field.op
     * @param {(value: any, {sequelize: Sequelize}) => any=} field.callback
     * @returns {{[p: string]: { [p: string]: any }}
     */
    allowedFilter(field) {
        if (typeof field === 'string' && field.includes(':')) {
            field = { field: field.split(':')[0], op: field.split(':')[1] };
        }

        if (typeof field === 'object') {
            if (!field.op && !field.callback) {
                return {
                    ...(this.filter?.[field.field] && { [field.column ?? field.field]: this.filter[field.field] }),
                };
            }

            if (field.op && field.callback) {
                return {
                    ...(this.filter?.[field.field] && {
                        [field.column ?? field.field]: { [Op[field.op]]: field.callback(this.filter[field.field], { sequelize: Sequelize }) },
                    }),
                };
            }

            return {
                ...(this.filter?.[field.field] && {
                    [field.column ?? field.field]: field.op
                        ? {
                              [Op[field.op]]:
                                  field.op === 'like' || field.io === 'notLike' ? `%${this.filter[field.field]}%` : this.filter[field.field],
                          }
                        : { [Op.eq]: field.callback(this.filter[field.field], { sequelize: Sequelize }) },
                }),
            };
        }

        return {
            ...(this.filter?.[field] && { [field]: this.filter[field] }),
        };
    }

    /**
     * Generate where options/condtions for search for multiple fields/column
     *
     * @param {string[]} fields
     * @returns {{[p: string]: { [p: string]: any }}
     */
    allowedSearch(fields) {
        return {
            ...(this.filter.search && {
                [Op.or]: fields.map((f) => ({
                    [`$${f}$`]: { [Op.like]: `%${this.filter.search}%` },
                })),
            }),
        };
    }

    /**
     * Allowed pagination on the list
     * @returns {{limit: number, offset: number}}
     */
    allowedPaginate() {
        const { page = 1, page_items: items = 50 } = this.filter;

        return {
            limit: items,
            offset: page * items - items,
        };
    }

    /**
     * Generate sequelize order
     *
     * @param {string|[string, string]} includes
     * @returns {{include: any[]}}
     */
    allowedSort(fields) {
        if (!this.filter.sort || this.filter.sort?.length === 0) {
            return { order: [['id', 'DESC']] };
        }

        const fieldMap = Object.fromEntries(fields.map((f) => (Array.isArray(f) ? f : [f, f])));

        let order = this.filter.sort.filter((s) => fieldMap[s[0]]).map((s) => [fieldMap[s[0]], s[1]]);

        if (order.length === 0) {
            order = [['id', 'DESC']];
        }

        return {
            order: order,
        };
    }

    /**
     * Create metadata for magination based on the result's count
     * @param {number} count
     * @returns {{page: number, page_items: number, max_page: number}}
     */
    paginateMetadata(count) {
        const { page = 1, page_items: items = 50 } = this.filter;
        return {
            page: page,
            page_items: items,
            max_page: count ? Math.ceil(count / items) : 0,
        };
    }

    /**
     * Paginate result of sequelize query
     * @param {object} result
     * @param {number} count Result count
     * @param {Model[]} rows Result data
     * @returns {{data: any[], page: number, page_items: number, max_page: number}}
     */
    paginateResult({ count, rows }) {
        return {
            data: rows,
            ...this.paginateMetadata(count),
        };
    }
}
