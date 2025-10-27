import { Sequelize } from 'sequelize';
import { COMPLETE_STATUS_ID, INVITE_CREDIT_TYPE } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class InviteService {
    constructor({ logger, database, helper, stripe }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.stripe = stripe;
    }

    /**
     * Create discovery call
     *
     * @param {number} userId User id of inviter
     * @param {number} inviteeId User id of newly registered account
     * @returns {Promise<void>}
     * @throws {InternalServerError} If failed to create discovery call
     */
    async createDiscoveryCall(userId, inviteeId) {
        if (!userId) return;

        if (!inviteeId) return;

        const t = await this.database.transaction();

        try {
            await this.database.models.UserInviteCredits.findOrCreate({
                where: { user_id: inviteeId, inviter_id: userId, type: INVITE_CREDIT_TYPE.DISCOVERY_CALL },
                defaults: {
                    user_id: userId,
                    invitee_id: inviteeId,
                    inviter_id: userId,
                    type: INVITE_CREDIT_TYPE.FREE,
                },
                transaction: t,
            });

            if (inviteeId) {
                await this.database.models.UserInviteCredits.findOrCreate({
                    where: { user_id: inviteeId, type: INVITE_CREDIT_TYPE.DISCOVERY_CALL },
                    defaults: {
                        user_id: inviteeId,
                        invitee_id: inviteeId,
                        inviter_id: userId,
                        type: INVITE_CREDIT_TYPE.FREE,
                    },
                    transaction: t,
                });
            }

            await t.commit();
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to discovery call', error);
        }
    }

    /**
     * Create visit discount
     *
     * @param {number} userId User id of completed visit
     * @returns {Promise<void>}
     * @throws {InternalServerError} If failed to create visit discount
     */
    async createVisitDiscount(userId) {
        if (!userId) return;

        const t = await this.database.transaction();

        try {
            const [completeMeeting, discoveryCall] = await Promise.all([
                this.database.models.Meetings.findOne({
                    where: {
                        user_id: userId,
                        status_id: COMPLETE_STATUS_ID,
                        [Sequelize.Op.or]: [
                            {
                                benefit_id: null,
                            },
                            {
                                benefit_id: {
                                    [Sequelize.Op.ne]: null,
                                },
                                stripe_coupon_id: {
                                    [Sequelize.Op.ne]: null,
                                },
                            },
                        ],
                    },
                }),
                this.database.models.UserInviteCredits.findOne({
                    where: { user_id: userId, invitee_id: userId, type: INVITE_CREDIT_TYPE.DISCOVERY_CALL },
                }),
            ]);

            if (!completeMeeting) return;

            if (!discoveryCall) return;

            if (!discoveryCall.inviter_id) return;

            await this.database.models.UserInviteCredits.findOrCreate({
                where: { user_id: discoveryCall.inviter_id, type: INVITE_CREDIT_TYPE.DISCOUNT, invitee_id: userId },
                defaults: {
                    user_id: discoveryCall.inviter_id,
                    invitee_id: userId,
                    inviter_id: discoveryCall.inviter_id,
                    type: INVITE_CREDIT_TYPE.DISCOUNT,
                },
                transaction: t,
            });

            await t.commit();
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to create visit discount', error);
        }
    }

    /**
     * Get user discovery call
     *
     * @param {number} userId User id of completed visit
     * @returns {Promise<UserInvites>}
     * @throws {InternalServerError} If failed to get user discovery call
     */
    async getUserDiscoveryCall(userId) {
        try {
            const credit = await this.database.models.UserInviteCredits.findOne({
                where: { user_id: userId, type: INVITE_CREDIT_TYPE.DISCOVERY_CALL, claimed_at: null },
            });

            if (!credit) throw new exceptions.NotFound('No record found');

            delete credit.dataValues.deleted_at;

            return credit;
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get user discovery call', error);
        }
    }

    /**
     * Get user visit discount
     *
     * @param {number} userId User id of completed visit
     * @returns {Promise<UserInvites>}
     * @throws {InternalServerError} If failed to get user visit discount
     */
    async getUserVisitDiscount(userId) {
        try {
            const [credits, stripeSettings] = await Promise.all([
                this.database.models.UserInviteCredits.findAll({
                    where: { user_id: userId, type: INVITE_CREDIT_TYPE.DISCOUNT, claimed_at: null },
                    order: [['id', 'ASC']],
                }),
                this.database.models.StripeSettings.findAll(),
            ]);

            if (!credits) throw new exceptions.NotFound('No record found');

            const settings = this.helper.arrayToObject(stripeSettings, 'key', 'value');
            const coupon = await this.stripe.coupons.retrieve(settings.discount_coupon_id);

            credits.forEach((credit) => {
                credit.setDataValue('percent_off', coupon.percent_off);

                delete credit.dataValues.deleted_at;
            });

            return credits;
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get user visit discount', error);
        }
    }
}
