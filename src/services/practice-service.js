import {
    USER_ACCOUNT_TYPE_ID,
    ACTIVE_STATUS_ID,
    INACTIVE_STATUS_ID,
    ADMIN_ACCOUNT_TYPE_ID,
    USER_PHOTO_PATH,
    USER_PHOTO_HEIGHT,
    USER_PHOTO_WIDTH,
    ASSET_URL,
    S3_OBJECT_URL,
    FREE_USER_TYPE_ID,
    PREMIUM_USER_TYPE_ID,
    NOTIFICATIONS,
    INACTIVE_ACCOUNT_PERIOD_IN_DAYS,
    DATE_FORMAT,
    WEEKLY_PERIOD,
    WEEKLY_PERIOD_UNIT,
    MONTHLY_PERIOD_UNIT,
    MONTHLY_PERIOD_LABEL_FORMAT,
    WEEKLY_PERIOD_LABEL_FORMAT,
    EXPIRED_PURCHASE_STATUS,
    CANCELLED_PURCHASE_STATUS,
    SUBSCRIPTION_PRODUCTS,
    CONVERSION_API_EVENTS,
} from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class PracticeService {
    constructor({ logger, database, password, helper, queryBuilder }) {
        this.database = database;
        this.logger = logger;
        this.password = password;
        this.helper = helper;
        this.queryBuilder = queryBuilder;
    }

    /**
     * Create provider
     *
     * @param {object} data
     * @param {string} data.name Provider name
     * @param {string} data.bio Provider bio
     * @param {string} data.npi Provider National Provider Indentifier
     * @param {object[]} data.license  Provider license
     * @param {string} data.license[].license License number/id
     * @param {string} data.license[].state License state issued
     * @param {object=} data.photo Provider photo
     * @returns {Promise<Providers>} Providers model instance
     * @throws {InternalServerError} If failed to create provider
     */
    async create(data) {
        const t = await this.database.transaction();
        try {
            const provider = await this.database.models.Practices.create(
                { ...data, photo: JSON.stringify(data.photo) },
                {
                    transaction: t,
                },
            );

            await t.commit();

            return provider;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to create provider', error);
        }
    }

    async update(provider, data) {
        const t = await this.database.transaction();
        try {
            console.log(data);
            await provider.update(
                {
                    ...data,
                    photo: JSON.stringify(data.photo),
                },
                {
                    transaction: t,
                },
            );

            await t.commit();

            return provider;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to update provider', error);
        }
    }

    async getAll(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const rows = await this.database.models.Practices.findAll({
                ...builder.allowedInclude(['user_profile']),
                where: {
                    ...builder.allowedFilter('id'),
                    ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                },
            });

            return rows;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get providers', error);
        }
    }

    async list(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const list = builder.paginateResult(
                await this.database.models.Practices.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    ...builder.allowedPaginate(),
                    where: {
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                        ...builder.allowedSearch(['name', 'bio', 'npi']),
                    },
                    order: filter.sort
                        ? this.helper.parseSortList(
                              filter.sort,
                              {
                                  id: undefined,
                                  name: undefined,
                              },
                              this.database,
                          )
                        : [['id', 'DESC']],
                }),
            );

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get provider list', error);
        }
    }
}
