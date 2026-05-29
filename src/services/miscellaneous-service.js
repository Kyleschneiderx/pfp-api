import * as dateFnsUtc from '@date-fns/utc';
import * as dateFns from 'date-fns';
import { Sequelize } from 'sequelize';
import crypto from 'crypto-js';
import {
    PREMIUM_USER_TYPE_ID,
    FREE_USER_TYPE_ID,
    EXPIRED_PURCHASE_STATUS,
    CANCELLED_PURCHASE_STATUS,
    GOOGLE_PAYMENT_PLATFORM,
    APPLE_PAYMENT_PLATFORM,
    SUBSCRIPTION_PRODUCTS,
    PAGES_TO_TRACK,
    ACTIVE_PURCHASE_STATUS,
    CONVERSION_API_EVENTS,
    DATETIME_FORMAT,
    STRIPE_PAYMENT_PLATFORM,
    APP_OPEN_URL,
} from '../constants/index.js';
import { WEBHOOK_EVENTS as REVENUECAT_WEBHOOK_EVENTS, CANCELLATION_REASON as REVENUECAT_CANCELLATION_REASON } from '../common/revenuecat/index.js';
import * as exceptions from '../exceptions/index.js';

export default class MiscellaneousService {
    constructor({ logger, database, inAppPurchase, revenuecat, facebookPixel, helper, stripe, keyManager, emailService, mailingListService }) {
        this.database = database;
        this.logger = logger;
        this.inAppPurchase = inAppPurchase;
        this.revenuecat = revenuecat;
        this.facebookPixel = facebookPixel;
        this.helper = helper;
        this.stripe = stripe;
        this.keyManager = keyManager;
        this.emailService = emailService;
        this.mailingListService = mailingListService;
    }

    /**
     * Get app privacy policy
     * @returns {Promise<AppStaticContents[]>} AppStaticContents instance
     * @throws {InternalServerError} If failed to get app privacy policy
     */
    async getPrivacyPolicy() {
        try {
            return this.database.models.AppStaticContents.findOne({ attributes: ['id', 'key', 'content'], where: { key: 'privacy_policy' } });
        } catch (error) {
            this.logger.error('Failed to get app privacy policy', error);

            throw new exceptions.InternalServerError('Failed to get app privacy policy', error);
        }
    }

    /**
     * Get app about app
     * @returns {Promise<AppStaticContents[]>} AppStaticContents instance
     * @throws {InternalServerError} If failed to get app privacy policy
     */
    async getAboutApp() {
        try {
            return this.database.models.AppStaticContents.findOne({ attributes: ['id', 'key', 'content'], where: { key: 'about_app' } });
        } catch (error) {
            this.logger.error('Failed to get app about app', error);

            throw new exceptions.InternalServerError('Failed to get app about app', error);
        }
    }

    /**
     * Get premium survey questions
     * @returns {Promise<SurveyQuestions[]>} SurveyQuestions instance
     * @throws {InternalServerError} If failed to get survey questions
     */
    async getSurveyQuestions() {
        try {
            return this.database.models.SurveyQuestions.findAll({
                attributes: { exclude: ['deleted_at', 'group_id'] },
                where: {},
                order: [['id', 'ASC']],
            });
        } catch (error) {
            this.logger.error('Failed to get survey questions', error);

            throw new exceptions.InternalServerError('Failed to get survey questions', error);
        }
    }

    /**
     * Check if survey question exist by id
     *
     * @param {number} id Survey question id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check survey question
     */
    async isSurveyQuestionExistById(id) {
        try {
            return Boolean(await this.database.models.SurveyQuestions.count({ where: { id: id } }));
        } catch (error) {
            this.logger.error('Failed to check survey question', error);

            throw new exceptions.InternalServerError('Failed to check survey question', error);
        }
    }

    /**
     * Update user survey answer
     *
     * @param {number} userId User account id
     * @param {object} answers
     * @param {number} answers.question_id Survey question id
     * @param {string} answers.yes_no Answer for the yes or no question
     * @param {string=} answers.if_yes_how_much_bother Answer for the if yes, how much does it bother you? question
     * @param {number=} pf_plan_id PF plan id (required if user has assigned PF plan)
     * @param {number=} day Day number (required if user has assigned PF plan)
     * @returns {Promise<void>}
     */
    async updateUserSurveyAnswer(userId, answers, pf_plan_id = null, day = null) {
        const dbTransaction = await this.database.transaction();
        try {
            const [user, surveyQuestionGroups, surveyQuestions, surveyQuestionAnswerScores, userPfPlan] = await Promise.all([
                this.database.models.Users.findOne({ where: { id: userId }, include: [{ association: 'user_profile' }] }),
                this.database.models.SurveyQuestionGroups.findAll({
                    include: { model: this.database.models.SurveyQuestionGroupIds, as: 'question_ids', separate: true },
                }),
                this.database.models.SurveyQuestions.findAll({
                    include: [{ model: this.database.models.SurveyQuestionGroupIds, as: 'group_ids' }],
                }),
                this.database.models.SurveyQuestionAnswerScores.findAll({}),
                this.database.models.UserPfPlans.findOne({ where: { user_id: userId } }),
            ]);

            const surveyQuestionGroupMap = {};

            let maxQuestionBinded = 0;

            const maxScore = 4;

            surveyQuestionGroups.forEach((item) => {
                surveyQuestionGroupMap[item.id] = item;

                if (item.question_ids.length > maxQuestionBinded) {
                    maxQuestionBinded = item.question_ids.length;
                }
            });

            const surveyQuestionGroupIdsMap = {};

            surveyQuestions.forEach((item) => {
                surveyQuestionGroupIdsMap[item.id] = item.group_ids.map((groupId) => groupId.group_id);
            });

            const answerScoreMap = {};

            surveyQuestionAnswerScores.forEach((item) => {
                answerScoreMap[item.key] = item.score;
            });

            const userAnswerByGroupScores = {};

            const answersArray = answers.map((answer) => {
                answer.if_yes_how_much_bother = answer.if_yes_how_much_bother?.toLowerCase();

                const answerScore = answer.yes_no === 'no' ? 0 : (answerScoreMap[answer.if_yes_how_much_bother.replace(/\s/g, '_')] ?? 0);

                const questionGroupIds = surveyQuestionGroupIdsMap[answer.question_id];

                questionGroupIds.forEach((groupId) => {
                    if (userAnswerByGroupScores[groupId]) {
                        userAnswerByGroupScores[groupId].score += answerScore;
                    } else {
                        userAnswerByGroupScores[groupId] = {
                            score: answerScore,
                            group_weight: surveyQuestionGroupMap[groupId].question_ids.length / maxQuestionBinded,
                            max_score: surveyQuestionGroupMap[groupId].question_ids.length * maxScore,
                            final_score: 0,
                            avg_score: 0,
                        };
                    }
                    userAnswerByGroupScores[groupId].avg_score = userAnswerByGroupScores[groupId].score / userAnswerByGroupScores[groupId].max_score;
                    userAnswerByGroupScores[groupId].final_score =
                        userAnswerByGroupScores[groupId].avg_score * userAnswerByGroupScores[groupId].group_weight;
                });

                return {
                    question_id: Number(answer.question_id),
                    yes_no: answer.yes_no,
                    if_yes_how_much_bother: answer.yes_no === 'no' ? '' : answer.if_yes_how_much_bother,
                    score: answerScore,
                };
            });

            const scoresArray = Object.keys(userAnswerByGroupScores).map((groupId) => ({
                question_group_id: parseInt(groupId, 10),
                score: userAnswerByGroupScores[groupId].score,
                max_score: userAnswerByGroupScores[groupId].max_score,
                final_score: this.helper.toPercent(userAnswerByGroupScores[groupId].final_score),
                avg_score: this.helper.toPercent(userAnswerByGroupScores[groupId].avg_score),
                group_weight: this.helper.toPercent(userAnswerByGroupScores[groupId].group_weight),
            }));

            const activeKey = this.keyManager.getActiveKey();
            const encrypted = this.keyManager.encrypt(activeKey.key, Buffer.from(JSON.stringify(answersArray), 'utf8'));
            const encryptMeta = {
                answers: {
                    kid: activeKey.keyId,
                    iv: encrypted.iv,
                    tag: encrypted.tag,
                },
            };

            await this.database.models.UserSurveyQuestionAnswers.create(
                {
                    user_id: userId,
                    answers: encrypted.ciphertext,
                    encrypt_meta: encryptMeta,
                    scores: scoresArray,
                    pf_plan_id: pf_plan_id,
                    user_pf_plan_id: userPfPlan?.id,
                    day: day,
                },
                { transaction: dbTransaction },
            );

            const highestScore = Math.max(...Object.keys(userAnswerByGroupScores).map((groupId) => userAnswerByGroupScores[groupId].avg_score));

            // if (!userPfPlan) {
            //     const recommendPfPlan = user.user_profile.is_pregnant
            //         ? await this.database.models.PfPlans.findOne({
            //               where: { status_id: PUBLISHED_PF_PLAN_STATUS_ID, is_custom: true, user_id: null, trimester: user.user_profile.trimester },
            //               order: this.database.literal(`RAND()`),
            //           })
            //         : user.user_profile.months_postpartum && user.user_profile.given_birth_last_six_months
            //           ? await this.database.models.PfPlans.findOne({
            //                 where: { status_id: PUBLISHED_PF_PLAN_STATUS_ID, is_custom: true, user_id: null, trimester: 4 },
            //                 order: this.database.literal(`RAND()`),
            //             })
            //           : await this.database.models.PfPlans.scope([
            //                 {
            //                     method: [
            //                         'withCategories',
            //                         {
            //                             where: {
            //                                 id:
            //                                     highestScore === 0
            //                                         ? surveyQuestionGroups.filter((group) => group.question_ids.length === 0).map((group) => group.id)
            //                                         : Object.keys(userAnswerByGroupScores).filter(
            //                                               (groupId) => userAnswerByGroupScores[groupId].avg_score === highestScore,
            //                                           ),
            //                             },
            //                             required: true,
            //                         },
            //                     ],
            //                 },
            //                 { method: ['defaultOrder', this.database.literal(`RAND()`)] },
            //             ]).findOne({
            //                 nest: true,
            //                 subQuery: false,
            //                 where: {
            //                     status_id: PUBLISHED_PF_PLAN_STATUS_ID,
            //                     is_custom: true,
            //                     user_id: null,
            //                     [Sequelize.Op.or]: [{ trimester: null }, { trimester: 0 }],
            //                 },
            //             });

            //     const dateToday = new dateFnsUtc.UTCDate();

            //     let startAt = dateToday;

            //     const lastRecordOfNewPfPlan = await this.database.models.UserPfPlans.findOne({
            //         where: { user_id: userId, pf_plan_id: recommendPfPlan ? recommendPfPlan.id : 3 },
            //         order: [['id', 'DESC']],
            //         paranoid: false,
            //     });

            //     startAt = lastRecordOfNewPfPlan ? lastRecordOfNewPfPlan.start_at : startAt;

            //     await this.database.models.UserPfPlans.create(
            //         {
            //             user_id: userId,
            //             pf_plan_id: recommendPfPlan ? recommendPfPlan.id : 3,
            //             start_at: startAt,
            //         },
            //         { transaction: dbTransaction },
            //     );
            // }

            await dbTransaction.commit();

            return userAnswerByGroupScores;
        } catch (error) {
            await dbTransaction.rollback();

            this.logger.error('Failed to answer survey', error);

            throw new exceptions.InternalServerError('Failed to answer survey', error);
        }
    }

    /**
     * Get user survey answers
     * @returns {Promise<SurveyQuestions[]>} SurveyQuestions instance
     * @throws {InternalServerError} If failed to get user survey answer
     */
    async getUserSurveyAnswers(userId) {
        try {
            const [surveyQuestions, userSurveyRecord] = await Promise.all([
                this.database.models.SurveyQuestions.findAll({
                    attributes: { exclude: ['deleted_at', 'created_at', 'updated_at'] },
                    where: {},
                    order: [['id', 'ASC']],
                }),
                this.database.models.UserSurveyQuestionAnswers.findOne({
                    where: { user_id: userId },
                    order: [['id', 'DESC']],
                }),
            ]);

            if (userSurveyRecord?.encrypt_meta?.answers) {
                userSurveyRecord.decryptData();
            }
            const answersMap = {};
            if (userSurveyRecord?.answers) {
                userSurveyRecord.answers.forEach((answer) => {
                    answersMap[answer.question_id] = {
                        yes_no: answer.yes_no,
                        if_yes_how_much_bother: answer.if_yes_how_much_bother,
                        updated_at: userSurveyRecord.updated_at,
                    };
                });
            }

            return surveyQuestions.map((question) => ({
                ...question.toJSON(),
                user_survey_question_answer: answersMap[question.id] || null,
            }));
        } catch (error) {
            this.logger.error('Failed to get user survey answers', error);

            throw new exceptions.InternalServerError('Failed to get user survey answers', error);
        }
    }

    /**
     * Get all user survey answers (historical data)
     * @param {number} userId User account id
     * @param {number=} page Page number for pagination
     * @param {number=} pageItems Number of items per page
     * @returns {Promise<{
     *  data: Array,
     *  page: number,
     *  page_items: number,
     *  max_page: number
     * }>} Paginated array of all survey answers with metadata
     * @throws {InternalServerError} If failed to get user survey answers
     */
    async getUserSurveyAnswersHistory(userId, page = 1, pageItems = 50) {
        try {
            const pageNumber = Number(page) || 1;
            const pageItemsNumber = Number(pageItems) || 50;

            const [surveyQuestions, { count, rows: userSurveyRecords }] = await Promise.all([
                this.database.models.SurveyQuestions.findAll({
                    attributes: { exclude: ['deleted_at', 'created_at', 'updated_at'] },
                    where: {},
                    order: [['id', 'ASC']],
                }),
                this.database.models.UserSurveyQuestionAnswers.findAndCountAll({
                    where: { user_id: userId },
                    distinct: true,
                    nest: true,
                    subQuery: false,
                    include: [
                        {
                            association: 'pf_plan',
                            required: false,
                            attributes: {
                                exclude: ['content', 'deleted_at'],
                            },
                        },
                    ],
                    order: [['id', 'DESC']],
                    limit: pageItemsNumber,
                    offset: pageNumber * pageItemsNumber - pageItemsNumber,
                }),
            ]);

            userSurveyRecords.forEach((record) => {
                if (record.encrypt_meta?.answers) record.decryptData();
            });
            const data = userSurveyRecords.map((record) => ({
                id: record.id,
                pf_plan_id: record.pf_plan_id,
                day: record.day,
                // answers: record.answers || [],
                // scores: record.scores || [],
                created_at: record.created_at,
                updated_at: record.updated_at,
                pf_plan: record.pf_plan || null,
                survey_questions: surveyQuestions.map((question) => {
                    const answer = record.answers?.find((a) => Number(a.question_id) === Number(question.id));
                    return {
                        ...question.toJSON(),
                        user_survey_question_answer: answer
                            ? {
                                  yes_no: answer.yes_no,
                                  if_yes_how_much_bother: answer.if_yes_how_much_bother,
                                  score: answer.score,
                              }
                            : null,
                    };
                }),
            }));

            return {
                data,
                page: pageNumber,
                page_items: pageItemsNumber,
                max_page: Math.ceil(count / pageItemsNumber),
            };
        } catch (error) {
            this.logger.error('Failed to get user survey answers history', error);

            throw new exceptions.InternalServerError('Failed to get user survey answers history', error);
        }
    }

    /**
     * Get user survey score summary
     *
     * @returns {Promise<{
     *  score: number,
     *  total: number,
     *  groups: Array
     * }>} User survey score summary
     * @throws {InternalServerError} If failed to get user survey score summary
     */
    async getUserSurveyScore(userId) {
        try {
            const [userSurveyRecord, surveyQuestionGroups] = await Promise.all([
                this.database.models.UserSurveyQuestionAnswers.findOne({
                    where: { user_id: userId },
                    order: [['id', 'DESC']],
                }),
                this.database.models.SurveyQuestionGroups.findAll({
                    attributes: ['id', ['value', 'name'], 'description'],
                }),
            ]);

            if (!userSurveyRecord?.scores || !Array.isArray(userSurveyRecord.scores)) {
                return {
                    score: 0,
                    total: 0,
                    groups: [],
                };
            }

            const groupsMap = {};
            surveyQuestionGroups.forEach((group) => {
                groupsMap[group.id] = group;
            });

            const surveyScores = userSurveyRecord.scores
                .map((score) => {
                    const group = groupsMap[score.question_group_id];
                    return {
                        score: score.score,
                        total: score.max_score,
                        question_group_id: score.question_group_id,
                        max_score: score.max_score,
                        final_score: score.final_score,
                        avg_score: score.avg_score,
                        group_weight: score.group_weight,
                        group: group ?? null,
                    };
                })
                .sort((a, b) => b.score - a.score);

            let totalScore = 0;

            let totalMaxScore = 0;

            surveyScores.forEach((surveyScore) => {
                totalScore += surveyScore.score;

                totalMaxScore += surveyScore.total;
            });

            return {
                score: totalScore,
                total: totalMaxScore,
                groups: surveyScores,
            };
        } catch (error) {
            this.logger.error('Failed to get user survey score summary', error);

            throw new exceptions.InternalServerError('Failed to get user survey score summary', error);
        }
    }

    /**
     * Get user subscription by user id
     *
     * @param {number} userId User account id
     * @returns {Promise<UserSubscriptions>} UserSubscriptions instance
     * @throws {InternalServerError} If failed to get subscription by user id
     */
    async getPaymentByUserId(userId) {
        let subscription = null;
        let user = null;
        try {
            [subscription, user] = await Promise.all([
                this.database.models.UserSubscriptions.findOne({
                    attributes: ['package_id', 'expires_at', 'platform'],
                    where: {
                        user_id: userId,
                        status: {
                            [Sequelize.Op.notIn]: [EXPIRED_PURCHASE_STATUS, CANCELLED_PURCHASE_STATUS],
                        },
                    },
                    order: [['id', 'DESC']],
                }),
                this.database.models.Users.findOne({
                    where: { id: userId },
                }),
            ]);
        } catch (error) {
            this.logger.error('Failed to get subscription by user id', error);

            throw new exceptions.InternalServerError('Failed to get subscription by user id', error);
        }

        if (!subscription) {
            return {
                package_id: null,
                expires_at: null,
                invited: user.type_id === PREMIUM_USER_TYPE_ID,
                platform: null,
            };
        }

        if (subscription.platform === STRIPE_PAYMENT_PLATFORM) {
            const product = await this.stripe.products.retrieve(subscription.package_id);
            subscription.dataValues.package_id = product.name;
        } else {
            subscription.dataValues.package_id = SUBSCRIPTION_PRODUCTS[subscription.dataValues.package_id] ?? 'Validating';
        }

        subscription.dataValues.invited = false;

        return subscription;
    }

    /**
     * Create payment for user subscription
     *
     * @param {object} data
     * @param {number} data.userId User account id
     * @returns {Promise<UserSubscriptions>} UserSubscriptions instance
     * @throws {InternalServerError} If failed to create payment
     */
    async createPayment(data) {
        try {
            return await this.database.transaction(async (transaction) => {
                await this.database.models.UserSubscriptions.update(
                    {
                        status: CANCELLED_PURCHASE_STATUS,
                        cancel_at: new dateFnsUtc.UTCDate(),
                    },
                    { where: { user_id: data.userId }, transaction: transaction },
                );

                const [payment] = await this.database.models.UserSubscriptions.upsert(
                    {
                        user_id: data.userId,
                        status: ACTIVE_PURCHASE_STATUS,
                    },
                    { transaction: transaction },
                );

                delete payment.dataValues.response;

                await this.database.models.Users.update(
                    { type_id: PREMIUM_USER_TYPE_ID },
                    {
                        where: { id: data.userId },
                        transaction: transaction,
                    },
                );

                return payment;
            });
        } catch (error) {
            this.logger.error('Failed to create payment', error);

            throw new exceptions.InternalServerError('Failed to create payment', error);
        }
    }

    /**
     * Get payment by purchase original reference
     *
     * @param {string} reference Purchase reference
     * @returns {Promise<UserSubscriptions>}
     * @throws {InternalServerError} If failed to get purchase by reference
     */
    async getPaymentByOriginalReference(reference) {
        try {
            return await this.database.models.UserSubscriptions.findOne({
                where: { original_reference: reference, status: ACTIVE_PURCHASE_STATUS },
            });
        } catch (error) {
            this.logger.error('Failed to get purchase by reference', error);

            throw new exceptions.InternalServerError('Failed to get purchase by reference', error);
        }
    }

    /**
     * Get payment by purchase reference
     *
     * @param {string} reference Purchase reference
     * @returns {Promise<UserSubscriptions>}
     * @throws {InternalServerError} If failed to get purchase by reference
     */
    async getPaymentByReference(reference) {
        try {
            return await this.database.models.UserSubscriptions.findOne({
                where: { reference: reference, status: ACTIVE_PURCHASE_STATUS },
            });
        } catch (error) {
            this.logger.error('Failed to get purchase by reference', error);

            throw new exceptions.InternalServerError('Failed to get purchase by reference', error);
        }
    }

    async _expireGoogleSubscription(subscription, verifiedReceipt) {
        let updateSubscription = null;

        let isDowngradeUser = false;

        if (!verifiedReceipt.autoRenewing) {
            if (
                Number(new Date(new dateFnsUtc.UTCDate(Number(verifiedReceipt.expiryTimeMillis))).getTime()) <
                Number(new Date(new dateFnsUtc.UTCDate()).getTime())
            ) {
                updateSubscription = {
                    status: CANCELLED_PURCHASE_STATUS,
                    cancel_at: new dateFnsUtc.UTCDate(),
                };
                isDowngradeUser = true;
            }
        } else if (verifiedReceipt.paymentState === undefined) {
            if (verifiedReceipt.cancelReason !== undefined) {
                updateSubscription = {
                    status: CANCELLED_PURCHASE_STATUS,
                    cancel_at: new dateFnsUtc.UTCDate(),
                };
            } else {
                updateSubscription = {
                    status: CANCELLED_PURCHASE_STATUS,
                };
            }

            isDowngradeUser = true;
        } else {
            updateSubscription = {
                reference: verifiedReceipt.orderId,
                expires_at: new dateFnsUtc.UTCDate(Number(verifiedReceipt.expiryTimeMillis)),
            };
        }

        if (updateSubscription) {
            await this.database.models.UserSubscriptions.update(updateSubscription, { where: { id: subscription.id } });
        }

        if (isDowngradeUser) {
            await this.database.models.Users.update({ type_id: FREE_USER_TYPE_ID }, { where: { id: subscription.user_id } });
        }
    }

    async _expireAppleSubscription(subscription, verifiedReceipt) {
        let updateSubscription = null;

        let isDowngradeUser = false;

        if (verifiedReceipt.originalTransactionId === subscription.original_reference && verifiedReceipt.transactionId === subscription.reference) {
            if (verifiedReceipt.revocationReason !== undefined) {
                updateSubscription = {
                    status: CANCELLED_PURCHASE_STATUS,
                    cancel_at: verifiedReceipt.revocationDate ? new dateFnsUtc.UTCDate(Number(verifiedReceipt.revocationDate)) : null,
                };

                isDowngradeUser = true;
            }
            if (
                Number(new Date(new dateFnsUtc.UTCDate(Number(verifiedReceipt.expiresDate))).getTime()) <
                Number(new Date(new dateFnsUtc.UTCDate()).getTime())
            ) {
                updateSubscription = {
                    status: CANCELLED_PURCHASE_STATUS,
                    cancel_at: new dateFnsUtc.UTCDate(),
                };
                isDowngradeUser = true;
            }
        } else {
            updateSubscription = {
                reference: verifiedReceipt.transactionId,
                expires_at: new dateFnsUtc.UTCDate(Number(verifiedReceipt.expiresDate)),
            };
        }

        if (updateSubscription) {
            await this.database.models.UserSubscriptions.update(updateSubscription, { where: { id: subscription.id } });
        }

        if (isDowngradeUser) {
            await this.database.models.Users.update({ type_id: FREE_USER_TYPE_ID }, { where: { id: subscription.user_id } });
        }
    }

    /**
     * Process subscription checke
     *
     * @returns {Promise<void>}
     */
    async expireUserSubscriptions() {
        const platformProcessor = {
            [GOOGLE_PAYMENT_PLATFORM]: async (subscription, receipt) => {
                const verifiedReceipt = await this.inAppPurchase.verifyGooglePurchase({
                    packageName: receipt['verificationData.localVerificationData'].packageName,
                    productId: receipt['verificationData.localVerificationData'].productId,
                    purchaseToken: receipt['verificationData.localVerificationData'].purchaseToken,
                });

                await this._expireGoogleSubscription(subscription, verifiedReceipt);
            },
            [APPLE_PAYMENT_PLATFORM]: async (subscription, receipt) => {
                let latestTransaction;

                try {
                    [latestTransaction] = await this.inAppPurchase.verifyApplePurchase(receipt['verificationData.localVerificationData']);
                } catch (error) {
                    /** empty */
                }

                await this._expireAppleSubscription(subscription, latestTransaction);
            },
        };

        let appleSubscriptions;

        let androidSubscriptions;
        try {
            const overallSubscriptions = [];
            appleSubscriptions = await this.database.models.CheckSubscriptionQueues.findOne({
                where: {
                    platform: APPLE_PAYMENT_PLATFORM,
                    is_pending: true,
                },
                order: [['id', 'ASC']],
            });
            if (appleSubscriptions) {
                appleSubscriptions.is_pending = false;

                await appleSubscriptions.save();

                overallSubscriptions.push(appleSubscriptions);
            }

            androidSubscriptions = await this.database.models.CheckSubscriptionQueues.findOne({
                where: {
                    platform: GOOGLE_PAYMENT_PLATFORM,
                    is_pending: true,
                },
                order: [['id', 'ASC']],
            });
            if (androidSubscriptions) {
                androidSubscriptions.is_pending = false;

                await androidSubscriptions.save();

                overallSubscriptions.push(androidSubscriptions);
            }

            if (overallSubscriptions.length) {
                await Promise.all(
                    overallSubscriptions.map(async (queue) => {
                        queue.subscriptions = JSON.parse(queue.subscriptions);

                        await Promise.all(
                            queue.subscriptions.map(async (subscription) => {
                                await platformProcessor[subscription.platform](subscription, subscription.response);
                            }),
                        );
                    }),
                );
            }

            if (androidSubscriptions) {
                await androidSubscriptions.destroy({ force: true });
            }

            if (appleSubscriptions) {
                await appleSubscriptions.destroy({ force: true });
            }
        } catch (error) {
            if (androidSubscriptions) {
                await androidSubscriptions.destroy({ force: true });
            }

            if (appleSubscriptions) {
                await appleSubscriptions.destroy({ force: true });
            }

            this.logger.error('Failed to expire user subscriptions', error);

            throw new exceptions.InternalServerError('Failed to expire user subscriptions', error);
        }
    }

    /**
     * Generate a queue of subscription to be check
     *
     * @returns {Promise<void>}
     */
    async queueSubscriptionCheck() {
        const subscriptionQueue = async (platform, limit) => {
            const filter = {
                where: {
                    platform: platform,
                    status: {
                        [Sequelize.Op.notIn]: [EXPIRED_PURCHASE_STATUS, CANCELLED_PURCHASE_STATUS],
                    },
                },
            };

            const count = await this.database.models.UserSubscriptions.count(filter);

            const maxPage = Math.ceil(count / limit);

            const queues = (
                await Promise.all(
                    [...Array(maxPage).keys()].map(async (queryPage) => {
                        let subscriptions = await this.database.models.UserSubscriptions.findAll({
                            ...filter,
                            raw: true,
                            limit: limit,
                            offset: (queryPage + 1) * limit - limit,
                        });
                        if (!subscriptions) {
                            return [];
                        }

                        subscriptions = await Promise.all(
                            subscriptions.map((subscription) => {
                                try {
                                    subscription.response = JSON.parse(subscription.response);
                                } catch (error) {
                                    /** empty */
                                }

                                return subscription;
                            }),
                        );

                        return {
                            subscriptions: JSON.stringify(subscriptions),
                            platform: platform,
                            is_pending: true,
                        };
                    }),
                )
            ).flat();

            await this.database.models.CheckSubscriptionQueues.bulkCreate(queues);
        };

        try {
            await Promise.all([subscriptionQueue(GOOGLE_PAYMENT_PLATFORM, 10), subscriptionQueue(APPLE_PAYMENT_PLATFORM, 20)]);
        } catch (error) {
            this.logger.error('Failed to queue subscription check', error);

            throw new exceptions.InternalServerError('Failed to queue subscription check', error);
        }
    }

    /**
     * Record device visit to pages
     *
     * @param {object} data
     * @param {string} data.deviceId Device unique id
     * @param {string} data.page Page visited
     * @returns {Promise<PageVisits>}
     * @throws {InternalServerError} Failed to record page visit
     */
    async createPageVisit(data) {
        try {
            const pageVisited = await this.database.models.PageVisits.findOne({
                where: {
                    device_id: data.deviceId,
                    page: data.page,
                },
            });
            if (pageVisited) {
                return pageVisited;
            }

            const totalPageVisit = await this.database.models.PageVisits.count({
                where: {
                    page: data.page,
                },
            });

            return this.database.models.PageVisits.create({ device_id: data.deviceId, page: data.page, total: totalPageVisit + 1 });
        } catch (error) {
            this.logger.error('Failed to record page visit.', error);

            throw new exceptions.InternalServerError('Failed to record page visit.', error);
        }
    }

    /**
     * Get page visits statistics
     *
     * @param {object} filter
     * @param {string=} filter.dateFrom Start date
     * @param {string=} filter.dateTo End date
     * @returns {<Promise<{
     *  total: number,
     *  pages: {
     *     page: string,
     *     label: string,
     *     total: number,
     *     percentage: number
     *  }[]
     * }>}
     * @throws {InternalServerError} Failed to get page visit stats
     *
     */
    async getPageVisitStats(filter) {
        try {
            const stats = await this.database.models.PageVisits.findAll({
                attributes: ['page', [Sequelize.fn('COUNT', '1'), 'total']],
                where: {
                    created_at: {
                        [Sequelize.Op.gte]: dateFns.format(new Date(`${filter.dateFrom}T00:00:00.000Z`), DATETIME_FORMAT),
                        [Sequelize.Op.lte]: dateFns.format(new Date(`${filter.dateTo}T23:59:59.000Z`), DATETIME_FORMAT),
                    },
                },
                group: ['page'],
            });

            const totalDevice = stats.find((stat) => stat.page === PAGES_TO_TRACK.WELCOME)?.total;

            const pagesToTrack = {};

            Object.keys(PAGES_TO_TRACK).forEach((key) => {
                if (PAGES_TO_TRACK[key] !== PAGES_TO_TRACK.WELCOME) {
                    pagesToTrack[PAGES_TO_TRACK[key]] = {
                        label: key,
                        total: 0,
                    };
                }
            });

            stats.forEach((stat) => {
                if (stat.page !== PAGES_TO_TRACK.WELCOME) {
                    pagesToTrack[stat.page].total = stat.total;
                }
            });

            return {
                total: totalDevice ?? 0,
                pages: Object.keys(pagesToTrack).map((page) => ({
                    page: page,
                    label: pagesToTrack[page].label,
                    total: pagesToTrack[page].total,
                    percentage: totalDevice ? Math.round((pagesToTrack[page].total / totalDevice) * 100) : 0,
                })),
            };
        } catch (error) {
            this.logger.error('Failed to get page visit stats.', error);

            throw new exceptions.InternalServerError('Failed to get page visit stats.', error);
        }
    }

    /**
     * Process RevenueCat webhooks
     *
     * @param {object} data
     * @returns {Promise<void>}
     * @throws {InternalServerError} Failed to process RevenueCat webhook.
     */
    async processRevenuecatWebhook(data) {
        if (process.env.APP_ENV === 'production' && data.event.app_user_id.includes('sndbx')) return;

        const revenuecatWebhook = await this.database.models.RevenuecatWebhooks.create({
            data: JSON.stringify(data),
            error: null,
        });

        try {
            const { event } = data;

            const allowedEvents = [
                REVENUECAT_WEBHOOK_EVENTS.INITIAL_PURCHASE,
                REVENUECAT_WEBHOOK_EVENTS.RENEWAL,
                REVENUECAT_WEBHOOK_EVENTS.CANCELLATION,
                REVENUECAT_WEBHOOK_EVENTS.EXPIRATION,
            ];
            if (!allowedEvents.includes(event.type)) {
                return;
            }

            const appUserId = this.revenuecat.parseCustomerId(event.app_user_id);

            const previousExpiredSubscription = await this.database.models.UserSubscriptions.findOne({
                where: {
                    user_id: appUserId,
                    status: [EXPIRED_PURCHASE_STATUS, CANCELLED_PURCHASE_STATUS],
                    original_reference: event.original_transaction_id,
                },
                order: [['id', 'DESC']],
            });

            let userSubscription =
                (await this.database.models.UserSubscriptions.findOne({
                    where: { user_id: appUserId, status: ACTIVE_PURCHASE_STATUS },
                    order: [['id', 'DESC']],
                })) || previousExpiredSubscription;

            if (!userSubscription) {
                throw new exceptions.InternalServerError('Subscription does not exist.');
            }

            const isTrial = event.period_type?.toLowerCase() === 'trial';

            const user = await this.database.models.Users.findOne({ where: { id: appUserId }, include: ['user_profile'] });

            const updateUserSubscriptionPayload = {
                ...(event.original_transaction_id && { original_reference: event.original_transaction_id }),
                reference: event.transaction_id,
                package_id: event.product_id.includes(':') ? event.product_id.split(':')[0] : event.product_id,
                platform: event?.store?.toLowerCase(),
                expires_at: new dateFnsUtc.UTCDate(Number(event.expiration_at_ms)),
                currency: event.currency,
                status: ACTIVE_PURCHASE_STATUS,
            };

            if (![REVENUECAT_WEBHOOK_EVENTS.EXPIRATION, REVENUECAT_WEBHOOK_EVENTS.CANCELLATION].includes(event.type)) {
                updateUserSubscriptionPayload.price = event.price_in_purchased_currency;
            }

            if (event.type === REVENUECAT_WEBHOOK_EVENTS.INITIAL_PURCHASE) {
                updateUserSubscriptionPayload.response = JSON.stringify(event);

                if (isTrial) {
                    this.emailService
                        .sendWelcomeEmail({
                            link: this.helper.generateDeepLinkUrl(),
                            receiver: {
                                address: user.email,
                                name: user.user_profile.name,
                            },
                        })
                        .catch((error) => {
                            this.logger.error('Failed to send welcome email.', error);
                        });
                }

                // this.mailingListService.addContactToPayingUserList(user.id).catch((error) => {
                //     this.logger.error('Failed to add user to SendGrid paying list.', error);
                // });
            }

            if (event.period_type?.toLowerCase() === 'trial') {
                updateUserSubscriptionPayload.trial_started_at = new dateFnsUtc.UTCDate(Number(event.purchased_at_ms));
            }

            if (
                ![REVENUECAT_WEBHOOK_EVENTS.RENEWAL, REVENUECAT_WEBHOOK_EVENTS.INITIAL_PURCHASE, REVENUECAT_WEBHOOK_EVENTS.CANCELLATION].includes(
                    event.type,
                )
            ) {
                updateUserSubscriptionPayload.cancel_at = new dateFnsUtc.UTCDate();
                updateUserSubscriptionPayload.status = EXPIRED_PURCHASE_STATUS;
            }

            if (event.type === REVENUECAT_WEBHOOK_EVENTS.CANCELLATION) {
                if (
                    [REVENUECAT_CANCELLATION_REASON.DEVELOPER_INITIATED, REVENUECAT_CANCELLATION_REASON.CUSTOMER_SUPPORT].includes(
                        event.cancel_reason,
                    )
                ) {
                    updateUserSubscriptionPayload.status = CANCELLED_PURCHASE_STATUS;
                }
            }

            this.database.models.UserSubscriptions.update(updateUserSubscriptionPayload, { where: { id: userSubscription.id } });

            if ([EXPIRED_PURCHASE_STATUS, CANCELLED_PURCHASE_STATUS].includes(updateUserSubscriptionPayload.status)) {
                await this.database.models.Users.update({ type_id: FREE_USER_TYPE_ID }, { where: { id: userSubscription.user_id } });
            } else {
                await this.database.models.Users.update({ type_id: PREMIUM_USER_TYPE_ID }, { where: { id: userSubscription.user_id } });
            }

            const conversionApiEvent = CONVERSION_API_EVENTS[event.type?.toUpperCase()];
            if (conversionApiEvent) {
                try {
                    this.facebookPixel.createEvent(conversionApiEvent, {
                        event_id: crypto.SHA256(`${userSubscription.user_id}|${conversionApiEvent ?? 'Unknown'}|${event.transaction_id}`).toString(),
                        user_data: {
                            em: crypto.SHA256(user.email).toString(),
                        },
                        custom_data: {
                            currency: event.currency,
                            value: event.price_in_purchased_currency,
                            transaction_id: event.transaction_id,
                        },
                    });

                    if (conversionApiEvent === 'Purchase' && event.period_type?.toLowerCase() === 'trial') {
                        this.facebookPixel.createEvent(CONVERSION_API_EVENTS.TRIAL, {
                            event_id: crypto
                                .SHA256(`${userSubscription.user_id}|${conversionApiEvent ?? 'Unknown'}|${event.transaction_id}`)
                                .toString(),
                            user_data: {
                                em: crypto.SHA256(user.email).toString(),
                            },
                            custom_data: {
                                currency: event.currency,
                                value: event.price_in_purchased_currency,
                                transaction_id: event.transaction_id,
                            },
                        });
                    }
                } catch (error) {
                    this.logger.error('Failed to send event to conversion api.', error);
                }
            }
        } catch (error) {
            this.logger.error('Failed to process RevenueCat webhook.', error);

            if (revenuecatWebhook) {
                await revenuecatWebhook.update({ error: { message: error.message, stack: error.stack } });
            }

            throw new exceptions.InternalServerError('Failed to process RevenueCat webhook. Error: ' + error.message, error);
        }
    }

    /**
     * Process Stripe webhooks
     *
     * @param {object} event Stripe webhook event
     * @returns {Promise<{msg: string}>}
     * @throws {InternalServerError} Failed to process Stripe webhook.
     */
    async processStripeWebhook(event) {
        const t = await this.database.transaction();
        try {
            await this.database.models.StripeWebhooks.create(
                {
                    event_type: event?.type || null,
                    data: JSON.stringify(event),
                },
                { transaction: t },
            );

            const allowedEvents = ['charge.succeeded', 'charge.refunded', 'account.updated'];

            if (!allowedEvents.includes(event.type)) {
                await t.commit();
                return { msg: 'Event ignored.' };
            }

            const {
                data: { object },
            } = event;

            // Connect account lifecycle events carry the connected account (not a customer/charge),
            // so reconcile the provider's cached onboarding status and return early.
            if (event.type === 'account.updated') {
                const connectedAccount = object;

                const provider = await this.database.models.Users.findOne({
                    where: { stripe_account_id: connectedAccount.id },
                });

                if (provider) {
                    provider.stripe_charges_enabled = Boolean(connectedAccount.charges_enabled);
                    provider.stripe_payouts_enabled = Boolean(connectedAccount.payouts_enabled);
                    provider.stripe_requirements = connectedAccount.requirements ?? null;

                    if (connectedAccount.details_submitted && !provider.stripe_onboarded_at) {
                        provider.stripe_onboarded_at = new Date();
                    }

                    await provider.save({ transaction: t });
                }

                await t.commit();
                return { msg: 'Successfully processed webhook.' };
            }

            const charge = object;

            const user = await this.database.models.Users.findOne({
                where: { stripe_id: object.customer },
            });

            if (!user) {
                await t.commit();
                return { msg: 'Payload ignored. User not found for Stripe customer.' };
            }

            if (!charge.payment_intent) {
                await t.commit();
                return { msg: 'Payload ignored. Payment intent not found in event payload.' };
            }

            if (event.type === 'charge.succeeded') {
                const paymentIntent = await this.stripe.paymentIntents.retrieve(charge.payment_intent);

                if (!paymentIntent.metadata?.product_id) {
                    await t.commit();
                    return { msg: 'Payload ignored. Product ID not found in event payload.' };
                }

                const product = await this.stripe.products.retrieve(paymentIntent.metadata?.product_id);
                if (!product) {
                    await t.commit();
                    return { msg: 'Payload ignored. Product not found for Stripe product.' };
                }

                const paymentMethodId = paymentIntent.payment_method || charge.payment_method;
                if (paymentMethodId) {
                    await this.stripe.customers.update(user.stripe_id, {
                        invoice_settings: {
                            default_payment_method: paymentMethodId,
                        },
                    });

                    user.default_card_id = paymentMethodId;
                    await user.save({ transaction: t });
                }

                await this.database.models.UserPromoCodes.bulkCreate(
                    Array.from({ length: Number(product.metadata?.generate_voucher) }, () => ({
                        user_id: user.id,
                        payment_id: null,
                        stripe_payment_intent_id: charge.payment_intent,
                        percent_off: Number(product.metadata?.voucher_percent_off),
                        claim_batch: 1,
                    })),
                    {
                        transaction: t,
                    },
                );
            } else if (event.type === 'charge.refunded') {
                const [meeting, userPromoCode] = await Promise.all([
                    this.database.models.Meetings.findOne({
                        where: { transaction_id: charge.payment_intent },
                    }),
                    this.database.models.UserPromoCodes.findOne({
                        where: { stripe_payment_intent_id: charge.payment_intent },
                    }),
                ]);

                if (meeting) {
                    await meeting.update(
                        {
                            amount_paid: meeting.amount_paid - charge.amount_refunded,
                            amount_refunded: charge.amount_refunded,
                        },
                        { transaction: t },
                    );
                }

                if (userPromoCode) {
                    await this.database.models.UserPromoCodes.destroy(
                        { where: { stripe_payment_intent_id: charge.payment_intent } },
                        { transaction: t },
                    );
                }
            }

            await t.commit();

            return { msg: 'Successfully processed webhook.' };
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to process Stripe webhook.', error);

            throw new exceptions.InternalServerError('Failed to process Stripe webhook.', error);
        }
    }

    async processStripeWebhookV0(event) {
        const t = await this.database.transaction();
        try {
            await this.database.models.StripeWebhooks.create(
                {
                    event_type: event?.type || null,
                    data: JSON.stringify(event),
                },
                { transaction: t },
            );

            const allowedEvents = ['charge.succeeded'];

            if (!allowedEvents.includes(event.type)) {
                return;
            }

            const {
                data: { object },
            } = event;

            const charge = object;

            const user = await this.database.models.Users.findOne({
                where: { stripe_id: object.customer },
            });

            if (!user) {
                throw new exceptions.InternalServerError('User not found for Stripe customer');
            }

            let userSubscription = await this.database.models.UserSubscriptions.findOne({
                where: {
                    user_id: user.id,
                    status: ACTIVE_PURCHASE_STATUS,
                },
                order: [['id', 'DESC']],
            });

            const paymentIntent = await this.stripe.paymentIntents.retrieve(charge.payment_intent);

            const product = await this.stripe.products.retrieve(paymentIntent.metadata?.product_id);
            if (!product) {
                throw new exceptions.InternalServerError('Product not found for Stripe product');
            }

            const paymentMethodId = paymentIntent.payment_method || charge.payment_method;
            if (paymentMethodId) {
                await this.stripe.customers.update(user.stripe_id, {
                    invoice_settings: {
                        default_payment_method: paymentMethodId,
                    },
                });

                user.default_card_id = paymentMethodId;
            }

            if (userSubscription) {
                await this.database.models.UserPromoCodes.bulkCreate(
                    Array.from({ length: Number(product.metadata?.generate_voucher) }, () => ({
                        user_id: user.id,
                        payment_id: null,
                        stripe_payment_intent_id: charge.payment_intent,
                        percent_off: Number(product.metadata?.voucher_percent_off),
                        claim_batch: 1,
                    })),
                    {
                        transaction: t,
                    },
                );

                await t.commit();

                return;
            }

            const subscriptionData = {
                user_id: user.id,
                reference: charge.payment_intent || charge.id,
                original_reference: charge.payment_intent || charge.id,
                price: charge.amount ? charge.amount / 100 : null,
                currency: charge.currency,
                package_id: paymentIntent.metadata?.product_id,
                status: ACTIVE_PURCHASE_STATUS,
                expires_at: null,
                cancel_at: null,
                trial_started_at: null,
                platform: STRIPE_PAYMENT_PLATFORM,
                shipping_address: charge?.shipping?.address,
                billing_address: charge?.billing_details?.address,
                response: JSON.stringify(charge),
            };

            [userSubscription] = await this.database.models.UserSubscriptions.upsert(
                { id: userSubscription?.id, ...subscriptionData },
                {
                    transaction: t,
                },
            );

            await this.database.models.UserPromoCodes.bulkCreate(
                Array.from({ length: Number(product.metadata?.generate_voucher) }, () => ({
                    user_id: user.id,
                    payment_id: userSubscription.id,
                    stripe_payment_intent_id: charge.payment_intent,
                    percent_off: Number(product.metadata?.voucher_percent_off),
                    claim_batch: 1,
                })),
                {
                    transaction: t,
                },
            );

            user.type_id = PREMIUM_USER_TYPE_ID;
            await user.save({ transaction: t });

            await t.commit();
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to process Stripe webhook.', error);

            throw new exceptions.InternalServerError('Failed to process Stripe webhook.', error);
        }
    }

    /**
     * Join user to waitlist
     * @param {number} userId
     * @returns
     */
    async joinWaitlist(userId) {
        try {
            const [user, userWaitlist] = await Promise.all([
                this.database.models.Users.scope(['withProfile']).findOne({
                    where: {
                        id: userId,
                    },
                }),
                this.database.models.Waitlist.findOne({
                    where: {
                        user_id: userId,
                    },
                }),
            ]);

            if (userWaitlist) return userWaitlist;

            return this.database.models.Waitlist.create({
                user_id: userId,
                email: user.email,
                name: user.user_profile.name,
            });
        } catch (error) {
            this.logger.error('Failed to join waitlist.', error);

            throw new exceptions.InternalServerError('Failed to join waitlist.', error);
        }
    }
}
