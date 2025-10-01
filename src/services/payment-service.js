import { Sequelize } from 'sequelize';
import {
    ADMIN_ACCOUNT_TYPE_ID,
    ASSET_URL,
    S3_OBJECT_URL,
    EDUCATION_PHOTO_PATH,
    EDUCATION_MEDIA_PATH,
    PUBLISHED_EDUCATION_STATUS_ID,
    FAVORITE_EDUCATION_STATUS,
    NOTIFICATIONS,
    DRAFT_EDUCATION_STATUS_ID,
    DRAFT_PF_PLAN_STATUS_ID,
    CONTENT_CATEGORIES_TYPE,
    CONTENT_PHOTO_WIDTH,
    CONTENT_PHOTO_HEIGHT,
} from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class PaymentService {
    constructor({ logger, database, helper, stripe }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.stripe = stripe;
    }

    /**
     * Create education
     * @param {object} data
     * @param {number} data.userId User id
     * @returns {Promise<Educations>} Educations model instance
     * @throws {InternalServerError} If failed to create education
     */
    async initiateSetupCard(userId) {
        try {
            const user = await this.database.models.Users.scope(['withProfile']).findOne({ where: { id: userId } });

            if (!user.stripe_id) {
                const customer = await this.stripe.customers.create({
                    email: user.email,
                    name: user.user_profile.name,
                });

                user.stripe_id = customer.id;
                await user.save();
            }

            const intent = await this.stripe.setupIntents.create({
                customer: user.stripe_id,
                payment_method_types: ['card'],
                usage: 'off_session',
            });

            return intent;
        } catch (error) {
            this.logger.error('Failed to initiate card setup.', error);

            throw new exceptions.InternalServerError('Failed to initiate card setup', error);
        }
    }
}
