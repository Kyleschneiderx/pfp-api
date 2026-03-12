import { Sequelize } from 'sequelize';
import * as exceptions from '../exceptions/index.js';
import { PREMIUM_USER_TYPE_ID } from '../constants/index.js';

export default class PromoCodeService {
    constructor({ logger, database, password, helper, queryBuilder }) {
        this.database = database;
        this.logger = logger;
        this.password = password;
        this.helper = helper;
        this.queryBuilder = queryBuilder;
    }

    /**
     * Create promo code
     *
     * @param {object} data
     * @param {string=} data.code Provider name
     * @param {number} data.times_to_claim Number of times promo code can be claim
     * @param {number} data.voucher_to_generate Voucher that will generate upon claim
     * @param {number=} data.percent_off  Percent off associated to code and voucher
     * @param {string=} data.expires_at Expiration date for promo code
     * @returns {Promise<PromoCodes>} Providers model instance
     * @throws {InternalServerError} If failed to create provider
     */
    async create(data) {
        const t = await this.database.transaction();
        try {
            if (!data?.code) {
                do {
                    data.code = this.helper.generatePromoCode();
                } while (await this.database.models.PromoCodes.count({ where: { code: data.code } }));
            }

            data.code = data.code.toUpperCase();

            const promoCode = await this.database.models.PromoCodes.create(data, {
                transaction: t,
            });

            await t.commit();

            return promoCode;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to create promo code', error);
        }
    }

    /**
     * Claim promo code
     *
     * @param {object} data
     * @param {number} data.user_id User id
     * @param {string} data.code Promo code
     * @returns {Promise<PromoCodes>} PromoCodes model instance
     * @throws {InternalServerError} If failed to claim promo code
     */
    async claim(data) {
        const t = await this.database.transaction();
        try {
            const promoCode = await this.database.models.PromoCodes.findOne({ where: { code: data.code }, transaction: t, lock: t.LOCK.UPDATE });

            const lastBatch = await this.database.models.UserPromoCodes.findOne({
                where: { promo_code_id: promoCode.id, user_id: data.user_id },
                order: [['claim_batch', 'DESC']],
            });

            const previousTotalClaimed = promoCode.total_claimed ?? 0;

            const voucherToGenerate = promoCode.voucher_to_generate || (promoCode.is_user_upgradable ? 1 : 0);

            const [vouchers] = await Promise.all([
                this.database.models.UserPromoCodes.bulkCreate(
                    Array.from({ length: voucherToGenerate }, () => ({
                        user_id: data.user_id,
                        promo_code_id: promoCode.id,
                        percent_off: promoCode.percent_off,
                        expires_at: promoCode.expires_at,
                        claimed_at: promoCode.voucher_to_generate <= 0 && promoCode.is_user_upgradable ? new Date().toISOString() : null,
                        claim_batch: (lastBatch?.claim_batch ?? 0) + 1,
                        is_user_upgradable: promoCode.is_user_upgradable,
                    })),
                    {
                        transaction: t,
                    },
                ),
                promoCode.increment('total_claimed', { transaction: t }),
            ]);

            if (promoCode.is_user_upgradable) {
                await this.database.models.Users.update({ type_id: PREMIUM_USER_TYPE_ID }, { where: { id: data.user_id }, transaction: t });
            }
            await t.commit();

            const promoCodeSnapshot = {
                id: promoCode.id,
                code: promoCode.code,
                times_to_claim: promoCode.times_to_claim,
                total_claimed: previousTotalClaimed + 1,
                voucher_to_generate: promoCode.voucher_to_generate,
                percent_off: promoCode.percent_off,
                expires_at: promoCode.expires_at,
                is_user_upgradable: promoCode.is_user_upgradable,
            };

            return { vouchers, promoCodeSnapshot };
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to create promo code', error);
        }
    }

    /**
     * Get promo codes list
     *
     * @param {object} filter
     * @param {string=} filter.search Searchable colums code
     * @param {string=} filter.code Promo code id
     * @param {string[]=} filter.include List of related models to be included
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.page_items Number of items return per page
     * @returns {Promise<{
     * data: PromoCodes[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} PromoCodes instance and pagination details
     * @throws {InternalServerError} If failed to voucher list
     */
    async list(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const list = builder.paginateResult(
                await this.database.models.PromoCodes.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    where: {
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter('code'),
                        ...builder.allowedSearch(['code']),
                    },
                    ...builder.allowedPaginate(),
                    ...builder.allowedSort(['id']),
                }),
            );

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get promo code list', error);
        }
    }

    /**
     * Get user promo code/voucher list
     *
     * @param {object} filter
     * @param {string=} filter.user_id User id
     * @param {string=} filter.promo_code_id Promo code id
     * @param {string[]=} filter.include List of related models to be included
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.page_items Number of items return per page
     * @returns {Promise<{
     * data: UserPromoCodes[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} UserPromoCodes instance and pagination details
     * @throws {InternalServerError} If failed to voucher list
     */
    async listVouchers(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const list = builder.paginateResult(
                await this.database.models.UserPromoCodes.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    ...builder.allowedInclude([
                        [
                            'promo_code',
                            () => ({
                                required: false,
                                paranoid: false,
                            }),
                        ],
                        'user_profile',
                        'inviter_profile',
                    ]),
                    where: {
                        expires_at: {
                            [Sequelize.Op.or]: [
                                {
                                    [Sequelize.Op.gte]: new Date().toISOString(),
                                },
                                {
                                    [Sequelize.Op.eq]: null,
                                },
                            ],
                        },
                        claimed_at: null,
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter('user_id'),
                        ...builder.allowedFilter('promo_code_id'),
                    },
                    ...builder.allowedSort(['id']),
                    ...builder.allowedPaginate(),
                }),
            );

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get voucher list', error);
        }
    }

    /**
     * Update promo code
     *
     * @param {PromoCodes} promoCode PromoCode instance
     * @param {object} data
     * @param {string=} data.code Provider name
     * @param {number} data.times_to_claim Number of times promo code can be claim
     * @param {number} data.voucher_to_generate Voucher that will generate upon claim
     * @param {number=} data.percent_off  Percent off associated to code and voucher
     * @param {string=} data.expires_at Expiration date for promo code
     * @returns {Promise<PromoCodes>} Providers model instance
     * @throws {InternalServerError} If failed to create provider
     */
    async update(promoCode, data) {
        const t = await this.database.transaction();
        try {
            if (!data?.code) {
                do {
                    data.code = this.helper.generatePromoCode();
                } while (await this.database.models.PromoCodes.count({ where: { code: data.code } }));
            }

            data.code = data.code.toUpperCase();

            promoCode.update(data);

            await t.commit();

            return promoCode;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to update promo code', error);
        }
    }
}
