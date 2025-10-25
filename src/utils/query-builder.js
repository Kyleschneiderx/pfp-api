import { Op } from 'sequelize';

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
     * @param {string|[string, () => void]} includes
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
     * @param {(value: any) => any=} field.callback
     * @returns {{[p: string]: { [p: string]: any }}
     */
    allowedFilter(field) {
        if (typeof field === 'object') {
            if (field.op && field.callback) {
                return {
                    ...(this.filter?.[field.field] && {
                        [field.column ?? field.field]: { [Op[field.op]]: field.callback(this.filter[field.field]) },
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
                        : { [Op.eq]: field.callback(this.filter[field.field]) },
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
}
