import { Sequelize } from 'sequelize';
import * as dateFns from 'date-fns';
import * as dateFnsUtc from '@date-fns/utc';
import { v4 as uuid } from 'uuid';
import {
    PFPLAN_PHOTO_PATH,
    ASSET_URL,
    S3_OBJECT_URL,
    ADMIN_ACCOUNT_TYPE_ID,
    PUBLISHED_PF_PLAN_STATUS_ID,
    FAVORITE_PF_PLAN_STATUS,
    NOTIFICATIONS,
    DRAFT_PF_PLAN_STATUS_ID,
    PF_PLAN_PROGRESS_RETENTION_PERION_IN_DAYS,
    DATE_FORMAT,
    TIME_FORMAT,
    CONTENT_CATEGORIES_TYPE,
    CONTENT_PHOTO_WIDTH,
    CONTENT_PHOTO_HEIGHT,
} from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class PfPlanService {
    constructor({ logger, database, helper, storage, notificationService, file, queryBuilder, awsStorage }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.storage = storage;
        this.notificationService = notificationService;
        this.file = file;
        this.queryBuilder = queryBuilder;
        this.awsStorage = awsStorage;
    }

    /**
     * Default PF plan relation
     *
     * @returns {object[]}
     */
    _defaultPfPlansRelation() {
        return [
            {
                model: this.database.models.Statuses,
                as: 'status',
                attributes: ['id', 'value'],
                where: {},
            },
        ];
    }

    /**
     * Default PF plan dailies relation
     *
     * @param {number} userId Account user id
     * @returns {object[]}
     */
    _defaultPfPlanDailiesRelation(userId) {
        return [
            {
                model: this.database.models.PfPlanDailyContents,
                as: 'pf_plan_daily_contents',
                attributes: {
                    include: ['id', 'sets', 'reps', 'hold', 'rest'],
                    exclude: [
                        'deleted_at',
                        'pf_plan_daily_id',
                        'pf_plan_id',
                        'exercise_id',
                        'created_at',
                        'updated_at',
                        'arrangement',
                        'education_id',
                    ],
                },
                include: [
                    ...((userId && [
                        {
                            model: this.database.models.UserPfPlanDailyProgress,
                            as: 'user_pf_plan_daily_progress',
                            required: false,
                            attributes: ['is_skip', 'is_fulfilled', 'fulfilled', 'unfulfilled', 'skipped'],
                            where: {
                                user_id: userId,
                            },
                        },
                    ]) ??
                        []),
                    {
                        model: this.database.models.Exercises,
                        as: 'exercise',
                        required: false,
                        attributes: {
                            exclude: ['deleted_at', 'reps', 'sets', 'hold', 'rest'],
                        },
                        where: {},
                    },
                    {
                        model: this.database.models.Educations,
                        as: 'education',
                        required: false,
                        attributes: {
                            exclude: ['deleted_at', 'content'],
                        },
                        where: {},
                    },
                ],
            },
        ];
    }

    /**
     * Compute PF plan progress percentage
     *
     * @param {number} fulfilled Number of fulfilled days
     * @param {number} unfulfilled Number of unfulfilled days
     * @returns
     */
    _computePfPlanProgressPercentage(fulfilled, unfulfilled) {
        if (fulfilled === undefined && unfulfilled === undefined) return 0;

        return Math.ceil((fulfilled / (fulfilled + unfulfilled)) * 100);
    }

    /**
     * Extract PF plan default content progress
     *
     * @param {number} contentDay PF plan content day
     * @param {number} elapsedDays Elapsed time from start to current date
     * @param {object=} dailyProgress User daily progress
     * @returns {object}
     */
    _extractPfPlanDefaultContentProgress(contentDay, elapsedDays, dailyProgress) {
        const defaultContentProgress =
            elapsedDays < contentDay
                ? null
                : {
                      is_skip: false,
                      is_fulfilled: false,
                  };
        return dailyProgress
            ? {
                  is_skip: dailyProgress?.is_skip,
                  is_fulfilled: dailyProgress?.is_fulfilled,
              }
            : defaultContentProgress;
    }

    /**
     * Extract PF plan default daily progress
     *
     * @param {number} contentDay PF plan content day
     * @param {number} elapsedDays Elapsed time from start to current date
     * @param {object=} dailyProgress User daily progress
     * @returns {object}
     */
    _extractPfPlanDefaultDailyProgress(contentDay, elapsedDays, dailyProgress) {
        const defaultDayProgress =
            elapsedDays < contentDay
                ? null
                : {
                      has_skip: false,
                      is_fulfilled: false,
                  };

        return dailyProgress
            ? {
                  has_skip: dailyProgress?.has_skip,
                  is_fulfilled: dailyProgress?.is_fulfilled,
              }
            : defaultDayProgress;
    }

    /**
     * Create PF plan
     *
     * @param {object} data
     * @param {number=} data.user_id User id where PF plan to be attached
     * @param {string} data.name PF plan name
     * @param {string} data.description PF plan description
     * @param {number[]} data.category_id Survey question group id
     * @param {boolean} data.is_custom PF plan custom state
     * @param {string} data.content PF plan content
     * @param {number} data.status_id PF plan status id
     * @param {object} data.photo PF plan photo
     * @param {object[]=} data.dailies PF plan daily content
     * @param {number} data.dailies[].day PF plan daily day indicator
     * @param {number} data.dailies[].name PF plan daily name
     * @param {object[]} data.dailies[].content
     * @param {number=} data.dailies[].content[].exercise_id PF plan daily content exercise id
     * @param {number=} data.dailies[].content[].sets PF plan daily content exercise sets
     * @param {number=} data.dailies[].content[].reps PF plan daily content exercise reps
     * @param {number=} data.dailies[].content[].hold PF plan daily content exercise hold
     * @param {number=} data.dailies[].content[].rest PF plan daily content exercise rest
     * @param {number=} data.dailies[].content[].education_id PF plan daily content education id
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If failed to create PF plan
     */
    async create(data) {
        const t = await this.database.transaction();
        try {
            const pfPlan = await this.database.models.PfPlans.create(
                {
                    ...data,
                    is_premium: true,
                    photo: JSON.stringify(data.photo),
                    content_categories: data?.category_id?.map((id) => ({
                        category_id: id,
                        content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN,
                    })),
                },
                {
                    transaction: t,
                    include: [{ association: 'content_categories' }],
                },
            );

            if (data.dailies) {
                let arrangement = 0;
                await this.database.models.PfPlanDailies.bulkCreate(
                    data.dailies.map((daily) => {
                        return {
                            pf_plan_id: pfPlan.id,
                            name: daily.name,
                            day: daily.day,
                            requires_pfdi_update: daily.requires_pfdi_update || false,
                            pf_plan_daily_contents: daily.contents.map((content) => {
                                arrangement += 1;

                                return {
                                    pf_plan_id: pfPlan.id,
                                    arrangement: arrangement,
                                    exercise_id: content.exercise_id,
                                    sets: content.sets,
                                    reps: content.reps,
                                    hold: content.hold,
                                    rest: content.rest,
                                    education_id: content.education_id,
                                };
                            }),
                            pf_plan_daily_forms:
                                daily.custom_form_ids && daily.custom_form_ids.length > 0
                                    ? daily.custom_form_ids.map((formId) => ({
                                          custom_form_id: formId,
                                      }))
                                    : [],
                        };
                    }),
                    {
                        include: [
                            {
                                association: 'pf_plan_daily_contents',
                            },
                            {
                                association: 'pf_plan_daily_forms',
                            },
                        ],
                        transaction: t,
                    },
                );
            }

            if (pfPlan.user_id) {
                const dateToday = new dateFnsUtc.UTCDate();

                const userPfPlans = await this.database.models.UserPfPlans.findOne({ where: { user_id: pfPlan.user_id } });

                if (userPfPlans) {
                    await this.database.models.UserPfPlans.destroy({ where: { user_id: pfPlan.user_id } }, { transaction: t });

                    userPfPlans.reset_at = dateToday;

                    await userPfPlans.save({ transaction: t });
                }

                await this.database.models.UserPfPlans.create(
                    {
                        user_id: pfPlan.user_id,
                        pf_plan_id: pfPlan.id,
                        start_at: dateToday,
                    },
                    { transaction: t },
                );
            }

            await t.commit();

            if (pfPlan.status_id === PUBLISHED_PF_PLAN_STATUS_ID && !pfPlan.is_custom && !pfPlan.user_id) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_PF_PLAN,
                    reference: JSON.stringify({ id: String(pfPlan.id), name: pfPlan.name }),
                });
            }

            return pfPlan;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to create PF plan.', error);

            throw new exceptions.InternalServerError('Failed to create PF plan', error);
        }
    }

    /**
     * Create PF plan
     *
     * @deprecated
     * @param {object} data
     * @param {number=} data.userId User id where PF plan to be attached
     * @param {string} data.name PF plan name
     * @param {string} data.description PF plan description
     * @param {number[]} data.categoryId Survey question group id
     * @param {boolean} data.isCustom PF plan custom state
     * @param {string} data.content PF plan content
     * @param {number} data.statusId PF plan status id
     * @param {object} data.photo PF plan photo
     * @param {object[]=} data.dailies PF plan daily content
     * @param {number} data.dailies[].day PF plan daily day indicator
     * @param {number} data.dailies[].name PF plan daily name
     * @param {object[]} data.dailies[].content
     * @param {number=} data.dailies[].content[].exercise_id PF plan daily content exercise id
     * @param {number=} data.dailies[].content[].sets PF plan daily content exercise sets
     * @param {number=} data.dailies[].content[].reps PF plan daily content exercise reps
     * @param {number=} data.dailies[].content[].hold PF plan daily content exercise hold
     * @param {number=} data.dailies[].content[].rest PF plan daily content exercise rest
     * @param {number=} data.dailies[].content[].education_id PF plan daily content education id
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If failed to create PF plan
     */
    async createPfPlan(data) {
        let storeResponse;
        try {
            if (data.photo) {
                data.photo.data = await this.file.resizeImage(data.photo?.data, CONTENT_PHOTO_WIDTH, CONTENT_PHOTO_HEIGHT);
            }

            storeResponse = await this.storage.store(data.photo, PFPLAN_PHOTO_PATH, {
                convertTo: 'webp',
                s3: { bucket: process.env.S3_BUCKET_NAME },
            });

            const pfPlanInfo = await this.database.transaction(async (transaction) => {
                const pfPlan = await this.database.models.PfPlans.create(
                    {
                        name: data.name,
                        description: data.description,
                        content: data.content,
                        photo: storeResponse?.path ? storeResponse?.path : null,
                        user_id: data.userId,
                        is_premium: true,
                        is_custom: data.isCustom,
                        status_id: data.statusId,
                    },
                    { transaction: transaction },
                );

                pfPlan.photo = this.helper.generateAssetUrl(pfPlan.photo);

                if (data.categoryId.length > 0) {
                    await this.database.models.ContentCategories.bulkCreate(
                        data.categoryId.map((id) => ({ category_id: id, content_id: pfPlan.id, content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN })),
                    );
                }

                if (data.dailies) {
                    let arrangement = 0;

                    await this.database.models.PfPlanDailies.bulkCreate(
                        data.dailies.map((daily) => ({
                            pf_plan_id: pfPlan.id,
                            name: daily.name,
                            day: daily.day,
                            pf_plan_daily_contents: daily.contents.map((content) => {
                                arrangement += 1;

                                return {
                                    pf_plan_id: pfPlan.id,
                                    arrangement: arrangement,
                                    exercise_id: content.exercise_id,
                                    sets: content.sets,
                                    reps: content.reps,
                                    hold: content.hold,
                                    rest: content.rest,
                                    education_id: content.education_id,
                                };
                            }),
                        })),
                        {
                            include: [
                                {
                                    model: this.database.models.PfPlanDailyContents,
                                    as: 'pf_plan_daily_contents',
                                },
                            ],
                            transaction: transaction,
                        },
                    );
                }

                if (pfPlan.user_id) {
                    const dateToday = new dateFnsUtc.UTCDate();

                    const userPfPlans = await this.database.models.UserPfPlans.findOne({ where: { user_id: pfPlan.user_id } });

                    if (userPfPlans) {
                        await this.database.models.UserPfPlans.destroy({ where: { user_id: data.userId } }, { transaction: transaction });

                        userPfPlans.reset_at = dateToday;

                        await userPfPlans.save({ transaction: transaction });
                    }

                    await this.database.models.UserPfPlans.create(
                        {
                            user_id: data.userId,
                            pf_plan_id: pfPlan.id,
                            start_at: dateToday,
                        },
                        { transaction: transaction },
                    );
                }

                return pfPlan;
            });

            if (pfPlanInfo.status_id === PUBLISHED_PF_PLAN_STATUS_ID && !pfPlanInfo.is_custom && !pfPlanInfo.user_id) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_PF_PLAN,
                    reference: JSON.stringify({ id: String(pfPlanInfo.id), name: pfPlanInfo.name }),
                });
            }

            return pfPlanInfo;
        } catch (error) {
            await this.storage.delete(storeResponse?.path, { s3: { bucket: process.env.S3_BUCKET_NAME } });

            this.logger.error('Failed to create PF plan.', error);

            throw new exceptions.InternalServerError('Failed to create PF plan', error);
        }
    }

    _updatePfPlanDailies = async ({ pfPlan, dailies, isNew, transaction }) => {
        if (!dailies) return;

        let arrangement = 0;

        let toRemoveDailiesIds = [];

        let toRemoveDailyContentsIds = [];

        const upcomingContentsIds = [];

        const upcomingDailiesIds = [];

        dailies.forEach((incomingDaily) => {
            upcomingDailiesIds.push(Number(incomingDaily.daily_id));

            incomingDaily.contents.forEach((incomingContent) => upcomingContentsIds.push(Number(incomingContent.content_id)));
        });

        const [pfPlanDailies, pfPlanDailyContents] = await Promise.all([
            this.database.models.PfPlanDailies.findAll({ where: { pf_plan_id: pfPlan.id } }),
            this.database.models.PfPlanDailyContents.findAll({ where: { pf_plan_id: pfPlan.id } }),
        ]);

        if (!isNew) {
            toRemoveDailyContentsIds = pfPlanDailyContents
                .filter((content) => !upcomingContentsIds.includes(content.id))
                .map((content) => content.id);

            toRemoveDailiesIds = pfPlanDailies.filter((daily) => !upcomingDailiesIds.includes(daily.id)).map((daily) => daily.id);
        }

        if (toRemoveDailyContentsIds.length) {
            await this.database.models.PfPlanDailyContents.destroy({ where: { id: toRemoveDailyContentsIds } }, { transaction: transaction });
        }

        if (toRemoveDailiesIds.length) {
            await this.database.models.PfPlanDailies.destroy({ where: { id: toRemoveDailiesIds } }, { transaction: transaction });
        }

        const updatePayload = dailies.map((daily) => ({
            daily: {
                id: isNew ? null : daily.daily_id,
                pf_plan_id: pfPlan.id,
                day: daily.day,
                name: daily.name,
                requires_pfdi_update: daily.requires_pfdi_update || false,
            },
            custom_form_ids: daily.custom_form_ids,
            contents: daily.contents.map((content) => {
                arrangement += 1;

                return {
                    id: isNew ? null : content.content_id,
                    pf_plan_id: pfPlan.id,
                    arrangement: arrangement,
                    exercise_id: content.exercise_id,
                    sets: content.sets,
                    reps: content.reps,
                    hold: content.hold,
                    rest: content.rest,
                    education_id: content.education_id,
                };
            }),
        }));

        await Promise.all(
            updatePayload.map(async (payload) => {
                const [updatedPfPlanDailies] = await this.database.models.PfPlanDailies.upsert(payload.daily, {
                    transaction: transaction,
                });

                await Promise.all(
                    payload.contents.map((content) =>
                        this.database.models.PfPlanDailyContents.upsert(
                            {
                                ...content,
                                pf_plan_daily_id: updatedPfPlanDailies.id,
                            },
                            { transaction: transaction },
                        ),
                    ),
                );

                // Handle custom forms for this daily
                if (payload.custom_form_ids && Array.isArray(payload.custom_form_ids)) {
                    await this.database.models.PfPlanDailyForms.destroy({ where: { pf_plan_daily_id: updatedPfPlanDailies.id }, transaction });
                    const createPromises = payload.custom_form_ids.map((fid) =>
                        this.database.models.PfPlanDailyForms.create(
                            { pf_plan_daily_id: updatedPfPlanDailies.id, custom_form_id: fid },
                            { transaction },
                        ),
                    );
                    await Promise.all(createPromises);
                }
            }),
        );
    };

    /**
     * Update pf plan
     *
     * @param {PfPlans} pfPlan PfPlans instance
     * @param {object} data
     * @param {number} data.id PF plan id
     * @param {number=} data.user_id User id where PF plan to be attached
     * @param {string=} data.name PF plan name
     * @param {string=} data.description PF plan description
     * @param {number[]=} data.category_id Survey question group id
     * @param {boolean} data.is_custom PF plan custom state
     * @param {string} data.content PF plan content
     * @param {number=} data.status_id PF plan status id
     * @param {object=} data.photo PF plan photo
     * @param {object[]=} data.exercises PF plan exercises
     * @param {number=} data.dailies[].daily_id PF plan daily id
     * @param {number} data.dailies[].day PF plan daily day indicator
     * @param {number} data.dailies[].name PF plan daily name
     * @param {number} data.dailies[].content[].content_id PF plan daily content id
     * @param {number=} data.dailies[].content[].exercise_id PF plan daily content workout id
     * @param {number=} data.dailies[].content[].sets PF plan daily content exercise sets
     * @param {number=} data.dailies[].content[].reps PF plan daily content exercise reps
     * @param {number=} data.dailies[].content[].hold PF plan daily content exercise hold
     * @param {number=} data.dailies[].content[].rest PF plan daily content exercise rest
     * @param {number=} data.dailies[].content[].education_id PF plan daily content education id
     * @returns {Promise<PfPlans>} PF plans model instance
     * @throws {InternalServerError} If failed to update pf plan
     */

    async update(pfPlan, data) {
        const t = await this.database.transaction();

        try {
            let versionControlledPfPlanId = null;

            const oldStatus = pfPlan.status_id;

            if (data.status_id === PUBLISHED_PF_PLAN_STATUS_ID && data.user_id) {
                versionControlledPfPlanId = pfPlan.id;
                pfPlan.isNewRecord = true;
                pfPlan.setDataValue('id', null);
            }

            pfPlan.set({
                ...data,
                photo: data.photo ? JSON.stringify(data.photo) : pfPlan.photo,
            });

            await pfPlan.save({ transaction: t });

            if (data.category_id?.length > 0) {
                await this.database.models.ContentCategories.destroy({
                    force: true,
                    where: { content_id: pfPlan.id, content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN },
                    transaction: t,
                });

                await this.database.models.ContentCategories.bulkCreate(
                    data.category_id.map((id) => ({ category_id: id, content_id: pfPlan.id, content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN })),
                    { transaction: t },
                );
            }

            await this._updatePfPlanDailies({ pfPlan, isNew: !!versionControlledPfPlanId, dailies: data.dailies, transaction: t });

            if (versionControlledPfPlanId) {
                await Promise.all([
                    this.database.models.PfPlans.destroy({ where: { id: versionControlledPfPlanId }, transaction: t }),
                    this.database.models.PfPlanDailies.destroy({ where: { pf_plan_id: versionControlledPfPlanId }, transaction: t }),
                    this.database.models.PfPlanDailyContents.destroy({ where: { pf_plan_id: versionControlledPfPlanId }, transaction: t }),
                ]);
            }

            await t.commit();

            if (pfPlan.user_id) {
                await this.selectPfPlan(pfPlan.id, pfPlan.user_id, {});
            }

            if (oldStatus === DRAFT_PF_PLAN_STATUS_ID && data.status_id === PUBLISHED_PF_PLAN_STATUS_ID && !pfPlan.is_custom && !pfPlan.user_id) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_PF_PLAN,
                    reference: JSON.stringify({ id: String(pfPlan.id), name: pfPlan.name }),
                });
            }

            return pfPlan;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to update PF plan.', error);

            throw new exceptions.InternalServerError('Failed to update PF plan', error);
        }
    }

    /**
     * Update pf plan
     *
     * @deprecated
     * @param {object} data
     * @param {number} data.id PF plan id
     * @param {number=} data.userId User id where PF plan to be attached
     * @param {string=} data.name PF plan name
     * @param {string=} data.description PF plan description
     * @param {number[]=} data.categoryId Survey question group id
     * @param {boolean} data.isCustom PF plan custom state
     * @param {string} data.content PF plan content
     * @param {number=} data.statusId PF plan status id
     * @param {object=} data.photo PF plan photo
     * @param {object[]=} data.exercises PF plan exercises
     * @param {number=} data.dailies[].daily_id PF plan daily id
     * @param {number} data.dailies[].day PF plan daily day indicator
     * @param {number} data.dailies[].name PF plan daily name
     * @param {number} data.dailies[].content[].content_id PF plan daily content id
     * @param {number=} data.dailies[].content[].exercise_id PF plan daily content workout id
     * @param {number=} data.dailies[].content[].sets PF plan daily content exercise sets
     * @param {number=} data.dailies[].content[].reps PF plan daily content exercise reps
     * @param {number=} data.dailies[].content[].hold PF plan daily content exercise hold
     * @param {number=} data.dailies[].content[].rest PF plan daily content exercise rest
     * @param {number=} data.dailies[].content[].education_id PF plan daily content education id
     * @returns {Promise<PfPlans>} PF plans model instance
     * @throws {InternalServerError} If failed to update pf plan
     */

    async updatePfPlan(data) {
        let storeResponse;
        try {
            const pfPlan = await this.database.models.PfPlans.findOne({ where: { id: data.id } });

            let versionControlledPfPlanId = null;

            const oldStatus = pfPlan.status_id;

            const oldPhoto = pfPlan.photo;

            if (data.photo) {
                data.photo.data = await this.file.resizeImage(data.photo?.data, CONTENT_PHOTO_WIDTH, CONTENT_PHOTO_HEIGHT);
            }

            storeResponse = await this.storage.store(data.photo, PFPLAN_PHOTO_PATH, {
                convertTo: 'webp',
                s3: { bucket: process.env.S3_BUCKET_NAME },
            });

            pfPlan.name = data.name;

            pfPlan.user_id = data.userId;

            pfPlan.description = data.description;

            pfPlan.content = data.content;

            pfPlan.photo = storeResponse?.path ? storeResponse?.path : pfPlan.photo;

            pfPlan.status_id = data.statusId;

            pfPlan.is_custom = data.isCustom;

            if (data.statusId === PUBLISHED_PF_PLAN_STATUS_ID && data.userId) {
                versionControlledPfPlanId = pfPlan.id;
                pfPlan.isNewRecord = true;
                pfPlan.setDataValue('id', null);
            }

            await pfPlan.save();

            await pfPlan.reload();

            await this.database.models.ContentCategories.destroy({
                force: true,
                where: { content_id: pfPlan.id, content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN },
            });

            if (data.categoryId?.length > 0) {
                await this.database.models.ContentCategories.bulkCreate(
                    data.categoryId.map((id) => ({ category_id: id, content_id: pfPlan.id, content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN })),
                );
            }

            if (storeResponse?.path !== undefined && oldPhoto) {
                await this.storage.delete(oldPhoto.replace(ASSET_URL, S3_OBJECT_URL), { s3: { bucket: process.env.S3_BUCKET_NAME } });
            }

            pfPlan.photo = this.helper.generateAssetUrl(pfPlan.photo);

            delete pfPlan.dataValues.deleted_at;

            await this._updatePfPlanDailies({ pfPlan, isNew: !!versionControlledPfPlanId, dailies: data.dailies });

            if (oldStatus === DRAFT_PF_PLAN_STATUS_ID && data.statusId === PUBLISHED_PF_PLAN_STATUS_ID && !pfPlan.is_custom && !pfPlan.user_id) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_PF_PLAN,
                    reference: JSON.stringify({ id: String(pfPlan.id), name: pfPlan.name }),
                });
            }

            if (versionControlledPfPlanId) {
                await Promise.all([
                    this.database.models.PfPlans.destroy({ where: { id: versionControlledPfPlanId } }),
                    this.database.models.PfPlanDailies.destroy({ where: { pf_plan_id: versionControlledPfPlanId } }),
                    this.database.models.PfPlanDailyContents.destroy({ where: { pf_plan_id: versionControlledPfPlanId } }),
                ]);
            }

            if (pfPlan.user_id) {
                await this.selectPfPlan(pfPlan.id, pfPlan.user_id, {});
            }

            return pfPlan;
        } catch (error) {
            await this.storage.delete(storeResponse?.path, { s3: { bucket: process.env.S3_BUCKET_NAME } });

            this.logger.error('Failed to update PF plan.', error);

            throw new exceptions.InternalServerError('Failed to update PF plan', error);
        }
    }

    /**
     * Get list of pf plans
     *
     * @param {object} filter
     * @param {number=} filter.auth Authenticated payload
     * @param {string=} filter.id Pf plan id
     * @param {string=} filter.name Pf plan name
     * @param {number=} filter.user_id User id
     * @param {string=} filter.status_id PF plan status id
     * @param {number=} filter.category_id PF plan category id
     * @param {boolean=} filter.favorite
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.page_items Number of items return per page
     * @param {boolean=} filter.with_archive Include soft deleted record (Internal Only)
     * @returns {Promise<{
     * data: PfPlans[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Pf Plans isntance and pagination details
     * @throws {InternalServerError} If failed to get pf plans
     * @throws {NotFoundError} If no records found
     */
    async list(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const list = builder.paginateResult(
                await this.database.models.PfPlans.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    distinct: true,
                    attributes: {
                        exclude: ['content'],
                    },
                    ...builder.allowedInclude([
                        'status',
                        [
                            'categories',
                            () => ({
                                through: { association: 'content_categories' },
                                where: filter.category_id ? { id: filter.category_id } : {},
                                required: filter.category_id ? true : false,
                            }),
                        ],
                        [
                            'user_pf_plan_progress',
                            () => ({
                                limit: 1,
                                separate: true,
                                required: false,
                                order: [['updated_at', 'DESC']],
                                where: { user_id: filter.auth.user_id },
                            }),
                        ],
                        [
                            'user_favorite_pf_plans',
                            () => ({
                                where: {
                                    user_id: filter.auth.user_id,
                                    ...(filter.favorite ? { is_favorite: filter.favorite } : {}),
                                },
                                required: !!filter.favorite,
                            }),
                        ],
                        [
                            'user_pf_plan',
                            () => ({
                                where: {
                                    user_id: filter.auth.user_id,
                                },
                                required: false,
                            }),
                        ],
                    ]),
                    where: {
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter('status_id'),
                        ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                        ...builder.allowedFilter('is_custom'),
                        ...builder.allowedFilter({ field: 'user_id', op: 'or', callback: (value) => [...(Array.isArray(value) ? value : [value])] }),
                    },
                    paranoid: !filter.with_archive ?? true,
                    ...builder.allowedSort(['id']),
                    ...builder.allowedPaginate(),
                }),
            );

            if (!list.data.length) throw new exceptions.NotFound('No records found.');

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            if (error instanceof exceptions.NotFound) throw error;

            throw new exceptions.InternalServerError('Failed to get PF plans', error);
        }
    }

    /**
     * Get list of pf plans
     *
     * @deprecated
     * @param {object} filter
     * @param {number=} filter.authenticatedUser Authenticated user
     * @param {string=} filter.id Pf plan id
     * @param {string=} filter.name Pf plan name
     * @param {number=} filter.userId User id
     * @param {string=} filter.statusId PF plan status id
     * @param {object=} filter.favorite
     * @param {number} filter.favorite.userId User account id
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.pageItems Number of items return per page
     * @param {boolean=} filter.withArchive Include soft deleted record (Internal Only)
     * @returns {Promise<{
     * data: PfPlans[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Pf Plans isntance and pagination details
     * @throws {InternalServerError} If failed to get pf plans
     * @throws {NotFoundError} If no records found
     */
    async getPfPlans(filter) {
        const options = {
            nest: true,
            subQuery: false,
            limit: filter.pageItems,
            offset: filter.page * filter.pageItems - filter.pageItems,
            attributes: {
                include: [
                    ...(filter?.authenticatedUser?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID
                        ? [[Sequelize.fn('COALESCE', Sequelize.col('user_pf_plan.user_id'), null, 0), 'is_selected']]
                        : []),
                ],
                exclude: ['status_id', 'content'],
            },
            where: {
                ...(filter.id && { id: filter.id }),
                ...(filter.statusId && { status_id: filter.statusId }),
                ...(filter?.authenticatedUser?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID
                    ? {
                          is_custom: false,
                          user_id: {
                              [Sequelize.Op.or]: [null, filter?.authenticatedUser?.user_id],
                          },
                      }
                    : {
                          user_id: filter.userId ? filter.userId : null,
                      }),
                ...(filter.name && { name: { [Sequelize.Op.like]: `%${filter.name}%` } }),
            },
            paranoid: !filter.withArchive ?? true,
        };

        let count;
        let rows;

        try {
            ({ count, rows } = await this.database.models.PfPlans.scope([
                'withStatus',
                'withCategories',
                {
                    method: [
                        'defaultOrder',
                        filter.sort &&
                            this.helper.parseSortList(
                                filter.sort,
                                {
                                    id: undefined,
                                    name: undefined,
                                    is_premium: undefined,
                                },
                                this.database,
                            ),
                    ],
                },
                ...(filter?.authenticatedUser?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID
                    ? [
                          {
                              method: [
                                  'withUserPfPlanProgress',
                                  {
                                      userId: filter?.authenticatedUser?.user_id,
                                  },
                              ],
                          },
                          {
                              method: [
                                  'withUserPfPlan',
                                  {
                                      userId: filter?.authenticatedUser?.user_id,
                                  },
                              ],
                          },
                      ]
                    : []),
                ...(filter?.favorite
                    ? [
                          {
                              method: [
                                  'withUserFavoritePfPlan',
                                  {
                                      userId: filter.favorite.userId,
                                      isFavorite: true,
                                  },
                              ],
                          },
                      ]
                    : []),
            ]).findAndCountAll(options));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get PF plans', error);
        }

        if (!rows.length) throw new exceptions.NotFound('No records found.');

        rows = rows.map((row) => {
            row.photo = this.helper.generateAssetUrl(row.photo);

            const userPfPlanProgress = row.user_pf_plan_progress?.[0];

            delete row.dataValues.user_pf_plan_progress;

            row.dataValues.user_pf_plan_progress_percentage = this._computePfPlanProgressPercentage(
                userPfPlanProgress?.fulfilled,
                userPfPlanProgress?.unfulfilled,
            );

            if (row.dataValues.is_selected !== undefined) {
                row.dataValues.is_selected = Boolean(row.dataValues.is_selected);
            }

            row.setDataValue('is_archived', !!row.deleted_at);

            delete row.dataValues.deleted_at;

            return row;
        });

        return {
            data: rows,
            page: filter.page,
            page_items: filter.pageItems,
            max_page: Math.ceil(count / filter.pageItems),
        };
    }

    /**
     * Get pf plan details including all exercises in it
     *
     * @param {number} id PF plan id
     * @param {object} filter
     * @param {number=} filter.statusId Workout status id
     * @param {boolean=} filter.withArchive Workout status id
     * @param {object=} filter.authenticatedUser Authenticated user
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If failed to get PF plan details
     */
    async getPfPlanDetails(id, filter) {
        try {
            const pfPlan = await this.database.models.PfPlans.scope(['withStatus', 'withCategories']).findOne({
                nest: true,
                subQuery: false,
                attributes: {
                    include: [
                        ...(filter?.authenticatedUser?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID
                            ? [
                                  [Sequelize.cast(Sequelize.fn('COALESCE', Sequelize.col('is_favorite'), null, 0), 'UNSIGNED'), 'is_favorite'],
                                  [
                                      Sequelize.cast(Sequelize.fn('COALESCE', Sequelize.col('user_pf_plan.user_id'), null, 0), 'UNSIGNED'),
                                      'is_selected',
                                  ],
                              ]
                            : []),
                    ],
                    exclude: ['status_id'],
                },
                include: [
                    {
                        model: this.database.models.PfPlanDailies,
                        as: 'pf_plan_dailies',
                        required: false,
                        attributes: {
                            exclude: ['deleted_at', 'pf_plan_id', 'created_at', 'updated_at'],
                        },
                        include: [...this._defaultPfPlanDailiesRelation(filter?.authenticatedUser?.user_id)],
                    },
                    ...(filter?.authenticatedUser?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID
                        ? [
                              {
                                  model: this.database.models.UserPfPlanProgress,
                                  as: 'user_pf_plan_progress',
                                  attributes: ['fulfilled', 'unfulfilled', 'skipped'],
                                  required: false,
                                  where: {
                                      user_id: filter?.authenticatedUser?.user_id,
                                  },
                                  limit: 1,
                                  order: [['updated_at', 'DESC']],
                              },
                              {
                                  model: this.database.models.UserFavoritePfPlans,
                                  as: 'user_favorite_pf_plans',
                                  attributes: [],
                                  required: false,
                                  where: {
                                      user_id: filter?.authenticatedUser?.user_id,
                                  },
                              },
                              {
                                  model: this.database.models.UserPfPlans,
                                  as: 'user_pf_plan',
                                  attributes: [],
                                  required: false,
                                  where: {
                                      user_id: filter?.authenticatedUser?.user_id,
                                  },
                              },
                          ]
                        : []),
                ],
                order: [
                    [{ model: this.database.models.PfPlanDailies, as: 'pf_plan_dailies' }, 'day', 'ASC'],
                    [
                        { model: this.database.models.PfPlanDailies, as: 'pf_plan_dailies' },
                        { model: this.database.models.PfPlanDailyContents, as: 'pf_plan_daily_contents' },
                        'arrangement',
                        'ASC',
                    ],
                ],
                where: {
                    id: id,
                    ...(filter?.statusId && { status_id: filter?.statusId }),
                },
                paranoid: !filter.withArchive ?? true,
            });

            pfPlan.photo = this.helper.generateAssetUrl(pfPlan.photo);

            if (pfPlan.dataValues.is_favorite !== undefined) {
                pfPlan.dataValues.is_favorite = Boolean(pfPlan.dataValues.is_favorite);
            }

            if (pfPlan.dataValues.is_selected !== undefined) {
                pfPlan.dataValues.is_selected = Boolean(pfPlan.dataValues.is_selected);
            }

            const userPfPlanProgress = pfPlan.user_pf_plan_progress?.[0];

            delete pfPlan.dataValues.user_pf_plan_progress;

            pfPlan.dataValues.user_pf_plan_progress_percentage = this._computePfPlanProgressPercentage(
                userPfPlanProgress?.fulfilled,
                userPfPlanProgress?.unfulfilled,
            );

            if (pfPlan.pf_plan_dailies) {
                pfPlan.dataValues.pf_plan_dailies = pfPlan.dataValues.pf_plan_dailies.map((pfPlanDaily) => {
                    pfPlanDaily.dataValues.contents = pfPlanDaily.pf_plan_daily_contents.map((pfPlanDailyContent) => {
                        if (pfPlanDailyContent.dataValues.exercise) {
                            pfPlanDailyContent.dataValues.exercise.sets = pfPlanDailyContent.sets;

                            pfPlanDailyContent.dataValues.exercise.reps = pfPlanDailyContent.reps;

                            pfPlanDailyContent.dataValues.exercise.hold = pfPlanDailyContent.hold;

                            pfPlanDailyContent.dataValues.exercise.rest = pfPlanDailyContent.rest;

                            pfPlanDailyContent.dataValues.exercise.photo = this.helper.generateAssetUrl(pfPlanDailyContent.exercise?.photo);

                            pfPlanDailyContent.dataValues.exercise.video = this.helper.generateAssetUrl(pfPlanDailyContent.exercise?.video);
                        }

                        delete pfPlanDailyContent.dataValues.user_pf_plan_daily_progress;

                        delete pfPlanDailyContent.dataValues.sets;

                        delete pfPlanDailyContent.dataValues.reps;

                        delete pfPlanDailyContent.dataValues.hold;

                        delete pfPlanDailyContent.dataValues.rest;

                        if (pfPlanDailyContent.dataValues.education) {
                            pfPlanDailyContent.dataValues.education.photo = this.helper.generateAssetUrl(pfPlanDailyContent.education?.photo);

                            pfPlanDailyContent.dataValues.education.media_upload = this.helper.generateAssetUrl(
                                pfPlanDailyContent.education?.media_upload,
                            );
                        }

                        return pfPlanDailyContent;
                    });

                    delete pfPlanDaily.dataValues.pf_plan_daily_contents;

                    return pfPlanDaily;
                });
            }

            pfPlan.setDataValue('is_archived', !!pfPlan.deleted_at);

            delete pfPlan.dataValues.deleted_at;

            return pfPlan;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get pf plan details', error);
        }
    }

    /**
     * Remove PF plan
     *
     * @param {PfPlans} pfPlan PFPlans instance
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to remove PF plan
     */
    async remove(pfPlan) {
        try {
            const [isRemoved] = await Promise.all([
                pfPlan.destroy(),
                this.database.models.PfPlanDailies.destroy({ where: { pf_plan_id: pfPlan.id } }),
                this.database.models.PfPlanDailyContents.destroy({ where: { pf_plan_id: pfPlan.id } }),
                this.database.models.UserPfPlans.destroy({ where: { pf_plan_id: pfPlan.id } }),
            ]);

            return isRemoved;
        } catch (error) {
            this.logger.error('Failed to remove PF plan', error);

            throw new exceptions.InternalServerError('Failed to remove PF plan', error);
        }
    }

    /**
     * Remove PF plan
     *
     * @deprecated
     * @param {number} id PF plan id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to remove PF plan
     */
    async removePfPlan(id) {
        try {
            const pfPlan = await this.database.models.PfPlans.findOne({ where: { id: id } });

            if (pfPlan.photo) {
                await this.storage.delete(pfPlan.photo.replace(ASSET_URL, S3_OBJECT_URL), { s3: { bucket: process.env.S3_BUCKET_NAME } });
            }

            await this.database.models.PfPlanDailies.destroy({ where: { pf_plan_id: id } });

            await this.database.models.PfPlanDailyContents.destroy({ where: { pf_plan_id: id } });

            return await pfPlan.destroy();
        } catch (error) {
            this.logger.error('Failed to remove PF plan', error);

            throw new exceptions.InternalServerError('Failed to remove PF plan', error);
        }
    }

    /**
     * Duplicate PF plan
     *
     * @param {PfPlans} pfPlan PfPlans instance
     * @returns {Promise<PfPlans>}
     * @throws {InternalServerError} If failed to duplicate PF plan
     */
    async duplicate(pfPlan) {
        const t = await this.database.transaction();
        try {
            const [pfPlanDailies, pfPlanContentCategories] = await Promise.all([
                this.database.models.PfPlanDailies.findAll({
                    where: { pf_plan_id: pfPlan.id },
                    include: [{ model: this.database.models.PfPlanDailyContents, as: 'pf_plan_daily_contents' }],
                }),
                this.database.models.ContentCategories.findAll({
                    where: { content_id: pfPlan.id, content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN },
                }),
            ]);

            let newFilePath = null;

            if (pfPlan.photo) {
                const fileStat = await this.awsStorage.stat(pfPlan.photo);
                const fileExtension = this.file.getExtensionByMimeType(fileStat.mimeType);
                const fileName = `${uuid()}.${fileExtension}`;
                newFilePath = `${PFPLAN_PHOTO_PATH}/${fileName}`;

                await this.awsStorage.copyFile(pfPlan.photo, newFilePath);
            }

            const newPfPlan = await this.database.models.PfPlans.create(
                {
                    name: `${pfPlan.name} Duplicate`,
                    description: pfPlan.description,
                    content: pfPlan.content,
                    photo: newFilePath,
                    is_premium: pfPlan.is_premium,
                    is_custom: pfPlan.is_custom,
                    status_id: DRAFT_PF_PLAN_STATUS_ID,
                    content_categories: pfPlanContentCategories.map((category) => ({
                        content_type: category.content_type,
                        category_id: category.category_id,
                    })),
                },
                {
                    include: [
                        {
                            association: 'content_categories',
                        },
                    ],
                    transaction: t,
                },
            );

            await this.database.models.PfPlanDailies.bulkCreate(
                pfPlanDailies.map((daily) => ({
                    pf_plan_id: newPfPlan.id,
                    name: daily.name,
                    day: daily.day,
                    pf_plan_daily_contents: daily.pf_plan_daily_contents.map((content) => ({
                        pf_plan_id: newPfPlan.id,
                        arrangement: content.arrangement,
                        exercise_id: content.exercise_id,
                        sets: content.sets,
                        reps: content.reps,
                        hold: content.hold,
                        rest: content.rest,
                        education_id: content.education_id,
                    })),
                })),
                {
                    include: [
                        {
                            association: 'pf_plan_daily_contents',
                        },
                    ],
                    transaction: t,
                },
            );

            await t.commit();

            delete newPfPlan.dataValues.content_categories;

            return newPfPlan;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to remove PF plan', error);

            throw new exceptions.InternalServerError('Failed to duplicate PF plan', error);
        }
    }

    /**
     * Duplicate PF plan
     *
     * @deprecated
     * @param {number} id PF plan id
     * @returns {Promise<PfPlans>}
     * @throws {InternalServerError} If failed to duplicate PF plan
     */
    async duplicatePfPlan(id) {
        let storeResponse;

        const t = await this.database.transaction();
        try {
            const [pfPlan, pfPlanDailies, pfPlanContentCategories] = await Promise.all([
                this.database.models.PfPlans.findOne({ where: { id: id } }),
                this.database.models.PfPlanDailies.findAll({
                    where: { pf_plan_id: id },
                    include: [{ model: this.database.models.PfPlanDailyContents, as: 'pf_plan_daily_contents' }],
                }),
                this.database.models.ContentCategories.findAll({
                    where: { content_id: id, content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN },
                }),
            ]);

            if (pfPlan.photo) {
                const photoName = pfPlan.photo.split(`${PFPLAN_PHOTO_PATH}/`)[1];

                storeResponse = await this.storage.duplicate(photoName, PFPLAN_PHOTO_PATH, `${PFPLAN_PHOTO_PATH}/${photoName}`, {
                    s3: { bucket: process.env.S3_BUCKET_NAME },
                });
            }

            const newPfPlan = await this.database.models.PfPlans.create(
                {
                    name: `${pfPlan.name} Duplicate`,
                    description: pfPlan.description,
                    content: pfPlan.content,
                    photo: storeResponse?.path ? storeResponse?.path : null,
                    is_premium: pfPlan.is_premium,
                    is_custom: pfPlan.is_custom,
                    status_id: DRAFT_PF_PLAN_STATUS_ID,
                    content_categories: pfPlanContentCategories.map((category) => ({
                        content_type: category.content_type,
                        category_id: category.category_id,
                    })),
                },
                {
                    include: [
                        {
                            model: this.database.models.ContentCategories,
                            as: 'content_categories',
                        },
                    ],
                },
            );

            newPfPlan.photo = this.helper.generateAssetUrl(newPfPlan.photo);

            await this.database.models.PfPlanDailies.bulkCreate(
                pfPlanDailies.map((daily) => ({
                    pf_plan_id: newPfPlan.id,
                    name: daily.name,
                    day: daily.day,
                    pf_plan_daily_contents: daily.pf_plan_daily_contents.map((content) => ({
                        pf_plan_id: newPfPlan.id,
                        arrangement: content.arrangement,
                        exercise_id: content.exercise_id,
                        sets: content.sets,
                        reps: content.reps,
                        hold: content.hold,
                        rest: content.rest,
                        education_id: content.education_id,
                    })),
                })),
                {
                    include: [
                        {
                            model: this.database.models.PfPlanDailyContents,
                            as: 'pf_plan_daily_contents',
                        },
                    ],
                },
            );

            await t.commit();

            delete newPfPlan.dataValues.content_categories;

            return newPfPlan;
        } catch (error) {
            await t.rollback();

            await this.storage.delete(storeResponse?.path, { s3: { bucket: process.env.S3_BUCKET_NAME } });

            this.logger.error('Failed to remove PF plan', error);

            throw new exceptions.InternalServerError('Failed to duplicate PF plan', error);
        }
    }

    /**
     * Check if pf plan exist using id
     *
     * @param {number} id PF plan id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check pf plan by id
     */
    async isPfPlanExistById(id) {
        try {
            return Boolean(await this.database.models.PfPlans.count({ where: { id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check pf plan', error);
        }
    }

    /**
     * Check if pf plan exist using id including archived
     *
     * @param {number} id PF plan id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check pf plan by id
     */
    async isPfPlanExistByIdWithArchive(id) {
        try {
            return Boolean(await this.database.models.PfPlans.count({ where: { id: id }, paranoid: false }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check pf plan', error);
        }
    }

    /**
     * Check if premium plan exist using id
     *
     * @param {number} id PF plan id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check pf plan by id
     */
    async isPublishedPfPlanExistById(id) {
        try {
            return Boolean(await this.database.models.PfPlans.count({ where: { id: id, status_id: PUBLISHED_PF_PLAN_STATUS_ID } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check published PF plan', error);
        }
    }

    /**
     * Check if pf plan has daily content
     *
     * @param {number} id PF plan id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check pf plan has daily content
     */
    async hasDailies(id) {
        try {
            return Boolean(await this.database.models.PfPlanDailies.count({ where: { pf_plan_id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check PF plan has daily content', error);
        }
    }

    /**
     * Update user PF plan favorite status
     *
     * @param {number} userId User account id
     * @param {number} pfPlanId PF plan id
     * @param {boolean} favoriteStatus PF plan favorite status
     * @throws {InternalServerError} If failed to update favorite PF plans
     * @returns {Promise<UserFavoritePfPlans>} UserFavoritePfPlans instance
     */
    async updateUserFavoritePfPlans(userId, pfPlanId, favoriteStatus) {
        try {
            const [userPfPlansFavorite, createdUserPfPlanFavorite] = await this.database.models.UserFavoritePfPlans.findOrCreate({
                where: {
                    user_id: userId,
                    pf_plan_id: pfPlanId,
                },
                defaults: {
                    user_id: userId,
                    pf_plan_id: pfPlanId,
                    is_favorite: favoriteStatus,
                },
            });

            if (userPfPlansFavorite) {
                userPfPlansFavorite.is_favorite = favoriteStatus;

                await userPfPlansFavorite.save();
            }

            return userPfPlansFavorite ?? createdUserPfPlanFavorite;
        } catch (error) {
            this.logger.error('Failed to update favorite PF plans.', error);

            throw new exceptions.InternalServerError('Failed to update favorite PF plans.', error);
        }
    }

    /**
     * Check if favorite PF plan exist using id
     *
     * @param {number} id PF plan id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check favorite PF plan by id
     */
    async isFavoritePfPlanExistById(id, userId) {
        try {
            return Boolean(
                await this.database.models.UserFavoritePfPlans.count({
                    where: { pf_plan_id: id, is_favorite: FAVORITE_PF_PLAN_STATUS, user_id: userId },
                }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check favorite PF plan', error);
        }
    }

    /**
     * Check if PF plan exist using name
     *
     * @param {string} name PF plan name
     * @param {number=} id PF plan id to be exempt
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check PF plan by name
     */
    async isPfPlanNameExist(name, id) {
        try {
            return Boolean(await this.database.models.PfPlans.count({ where: { name: name, ...(id && { id: { [Sequelize.Op.ne]: id } }) } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check PF plan', error);
        }
    }

    /**
     * Select PF plan program
     *
     * @param {number} id PF plan id
     * @param {number} userId User account id
     * @param {object} data
     * @param {boolean=} data.isStartOver Start over the PF plan progress
     * @returns {Promise<UserPfPlans>} UserPfPlans instance
     * @throws {InternalServerError} If failed to select PF plan program
     */
    async selectPfPlan(id, userId, data) {
        const t = await this.database.transaction();
        try {
            const dateToday = new dateFnsUtc.UTCDate();

            let startAt = dateToday;

            const lastRecordOfNewPfPlan = await this.database.models.UserPfPlans.findOne({
                where: { user_id: userId, pf_plan_id: id },
                order: [['id', 'DESC']],
                paranoid: false,
            });

            startAt = lastRecordOfNewPfPlan ? lastRecordOfNewPfPlan.start_at : startAt;

            await this.database.models.UserPfPlans.destroy({ where: { user_id: userId } }, { t });

            if (data.isStartOver) {
                lastRecordOfNewPfPlan.reset_at = dateToday;

                await lastRecordOfNewPfPlan.save({ transaction: t });

                await this.database.models.UserPfPlanDailyProgress.destroy({ where: { user_id: userId, pf_plan_id: id } }, { t });

                await this.database.models.UserPfPlanProgress.destroy({ where: { user_id: userId, pf_plan_id: id } }, { t });

                startAt = dateToday;
            }

            const userPfPlan = this.database.models.UserPfPlans.create({ user_id: userId, pf_plan_id: id, start_at: startAt }, { t });

            await t.commit();

            return userPfPlan;
        } catch (error) {
            await t.rollback();
            this.logger.error('Failed to select PF plan', error);

            throw new exceptions.InternalServerError('Failed to select PF plan', error);
        }
    }

    /**
     * Remove selected PF plan program
     *
     * @param {number} id PF plan id
     * @param {number} userId User account id
     * @returns {Promise<UserPfPlans>} UserPfPlans instance
     * @throws {InternalServerError} If failed to deselect PF plan program
     */
    async deselectPfPlan(id, userId) {
        try {
            await this.database.models.UserPfPlans.destroy({ where: { user_id: userId, pf_plan_id: id } });
        } catch (error) {
            this.logger.error('Failed to deselect PF plan', error);

            throw new exceptions.InternalServerError('Failed to deselect PF plan', error);
        }
    }

    /**
     * Get selected PF plan by user id
     *
     * @param {number} userId User account id
     * @returns {Promise<UserPfPlans>} UserPfPlans instance
     * @throws {InternalServerError} If failed to get selected PF plan
     */
    async getUserPfPlan(userId) {
        try {
            return await this.database.models.UserPfPlans.findOne({ where: { user_id: userId }, include: [{ association: 'pf_plan' }] });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get selected PF plan', error);
        }
    }

    /**
     * Get selected PF plan by user id
     *
     * @deprecated
     * @param {number} userId User account id
     * @returns {Promise<UserPfPlans>} UserPfPlans instance
     * @throws {InternalServerError} If failed to get selected PF plan
     */
    async getSelectedPfPlanByUserId(userId) {
        try {
            return await this.database.models.UserPfPlans.findOne({ where: { user_id: userId } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get selected PF plan', error);
        }
    }

    /**
     * Check if PF plan is selected
     *
     * @param {number} id
     * @param {number} userId
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check selected PF plan
     */
    async isPfPlanSelectedById(id, userId) {
        try {
            return Boolean(await this.database.models.UserPfPlans.count({ where: { user_id: userId, pf_plan_id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check selected PF plan', error);
        }
    }

    /**
     * Get PF plan daily content
     *
     * @param {number} pfPlanId PF plan id
     * @param {number} id PF plan daily id
     * @returns {Promise<PfPlanDailyContents>} PfPlanDailyContents instance
     * @throws {InternalServerError} If failed to get PF plan content
     */
    async getPfPlanDailyContentById(pfPlanId, id) {
        try {
            return this.database.models.PfPlanDailyContents.findOne({ where: { id: id, pf_plan_id: pfPlanId } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get PF plan content', error);
        }
    }

    /**
     * Get PF plan daily
     *
     * @param {number} pfPlanId PF plan id
     * @param {number} id PF plan daily id
     * @returns {Promise<PfPlanDailies>} PfPlanDailies instance
     * @throws {InternalServerError} If failed to get PF plan daily
     */
    async getPfPlanDailyById(pfPlanId, id) {
        try {
            return this.database.models.PfPlanDailies.findOne({ where: { id: id, pf_plan_id: pfPlanId } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get PF plan daily', error);
        }
    }

    /**
     * Update PF plan progress
     *
     * @param {number} pfPlanId PF plan id
     * @param {object} data
     * @param {number} data.userId User account id
     * @param {PfPlanDailies} data.pfPlanDaily PfPlanDailies instance
     * @param {PfPlanDailyContents} data.content PfPlanDailyContents instance
     * @param {boolean=} data.isSkip Skip PF plan daily content
     * @throws {InternalServerError} If failed to update PF plan progress
     * @returns {Promise<void>}
     */
    async updatePfPlanProgress(pfPlanId, data) {
        const toRollback = [];

        try {
            const pfPlanLastContentDay = await this.database.models.PfPlanDailies.findOne({
                where: { pf_plan_id: pfPlanId },
                order: [['day', 'DESC']],
            });

            let userPfPlanProgress = await this.database.models.UserPfPlanProgress.findOne({
                where: { user_id: data.userId, pf_plan_id: pfPlanId, day: data.pfPlanDaily.day },
            });

            let userPfPlanDailyProgress = null;

            let totalUserPfPlanDailyFulfilled = null;

            let pfPlanDailyTotalContents = null;

            if (data.content !== undefined) {
                [userPfPlanDailyProgress, totalUserPfPlanDailyFulfilled, pfPlanDailyTotalContents] = await Promise.all([
                    this.database.models.UserPfPlanDailyProgress.findOne({
                        where: {
                            user_id: data.userId,
                            pf_plan_id: pfPlanId,
                            day: data.pfPlanDaily.day,
                            pf_plan_daily_id: data.content.pf_plan_daily_id,
                            pf_plan_daily_content_id: data.content.id,
                        },
                    }),
                    this.database.models.UserPfPlanDailyProgress.count({
                        where: { user_id: data.userId, pf_plan_id: pfPlanId, pf_plan_daily_id: data.content.pf_plan_daily_id, is_fulfilled: true },
                    }),
                    this.database.models.PfPlanDailyContents.count({
                        where: {
                            pf_plan_id: pfPlanId,
                            pf_plan_daily_id: data.content.pf_plan_daily_id,
                        },
                    }),
                ]);

                totalUserPfPlanDailyFulfilled += Number(!data.isSkip);

                const userPfPlanDailyProgressResult = await this.database.models.UserPfPlanDailyProgress.upsert({
                    id: userPfPlanDailyProgress?.id,
                    user_id: data.userId,
                    pf_plan_id: pfPlanId,
                    pf_plan_daily_id: data.content.pf_plan_daily_id,
                    pf_plan_daily_content_id: data.content.id,
                    day: data.pfPlanDaily.day,
                    is_skip: data.isSkip,
                    is_fulfilled: !data.isSkip,
                    fulfilled: totalUserPfPlanDailyFulfilled,
                    unfulfilled: Math.max(pfPlanDailyTotalContents - totalUserPfPlanDailyFulfilled, 0),
                    total_contents: pfPlanDailyTotalContents,
                });

                [userPfPlanDailyProgress] = userPfPlanDailyProgressResult;

                if (userPfPlanDailyProgressResult[1]) toRollback.push(userPfPlanDailyProgress);

                userPfPlanDailyProgress.skipped = await this.database.models.UserPfPlanDailyProgress.count({
                    where: { user_id: data.userId, pf_plan_id: pfPlanId, pf_plan_daily_id: data.content.pf_plan_daily_id, is_skip: true },
                });

                totalUserPfPlanDailyFulfilled = await this.database.models.UserPfPlanDailyProgress.count({
                    where: { user_id: data.userId, pf_plan_id: pfPlanId, pf_plan_daily_id: data.content.pf_plan_daily_id, is_fulfilled: true },
                });

                userPfPlanDailyProgress.unfulfilled = Math.max(pfPlanDailyTotalContents - totalUserPfPlanDailyFulfilled, 0);

                await userPfPlanDailyProgress.save();
            }

            const userPfPlanFulfilled = await this.database.models.UserPfPlanDailyProgress.findAll({
                attributes: ['pf_plan_daily_id', [Sequelize.fn('COUNT', 1), 'total_is_fulfilled'], 'total_contents'],
                where: {
                    user_id: data.userId,
                    pf_plan_id: pfPlanId,
                    is_fulfilled: 1,
                },
                group: ['pf_plan_daily_id'],
                having: {
                    total_is_fulfilled: {
                        [Sequelize.Op.gte]: Sequelize.col('total_contents'),
                    },
                },
            });

            const userPfPlanDailyWithSkip = await this.database.models.UserPfPlanProgress.findAll({
                where: { user_id: data.userId, pf_plan_id: pfPlanId, has_skip: true },
            });

            [userPfPlanProgress] = await this.database.models.UserPfPlanProgress.upsert({
                id: userPfPlanProgress?.id,
                user_id: data.userId,
                pf_plan_id: pfPlanId,
                day: data.pfPlanDaily.day,
                total_days: pfPlanLastContentDay.day,
                has_skip: userPfPlanDailyProgress ? Boolean(userPfPlanDailyProgress.skipped) : true,
                is_fulfilled: userPfPlanDailyProgress ? !userPfPlanDailyProgress.unfulfilled : false,
                fulfilled: userPfPlanFulfilled.length,
                unfulfilled: Math.max(pfPlanLastContentDay.day - userPfPlanFulfilled.length, 0),
                skipped: userPfPlanDailyWithSkip.length,
            });

            userPfPlanProgress.dataValues.is_skip = data.isSkip;

            return userPfPlanProgress;
        } catch (error) {
            await Promise.all(toRollback.map((record) => record.destroy({ force: true })));

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to update PF plan progress.', error);
        }
    }

    /**
     * Get pf plan details including all exercises in it
     *
     * @param {number} userPfPlan UserPfPlans model instance
     * @param {object} options
     * @param {object} options.authenticatedUser Authenticated user
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If failed to get PF plan details
     */
    async getPfPlanProgress(userPfPlan, options) {
        try {
            const userPfPlanProgress = await this.database.models.UserPfPlanProgress.findAll({
                where: { pf_plan_id: userPfPlan.pf_plan_id, user_id: userPfPlan.user_id },
            });

            const userPfPlanProgressObject = {};

            userPfPlanProgress.forEach((progress) => {
                userPfPlanProgressObject[progress.day] = progress;
            });

            const startPlan = userPfPlan.start_at;

            const currentDate = new Date();

            const dayDifference = dateFns.differenceInDays(dateFns.format(currentDate, DATE_FORMAT), dateFns.format(startPlan, DATE_FORMAT));

            const pfPlan = await this.database.models.PfPlans.findOne({
                nest: true,
                subQuery: false,
                attributes: {
                    exclude: [
                        ...['deleted_at', 'status_id'],
                        ...(options?.authenticatedUser?.account_type_id === ADMIN_ACCOUNT_TYPE_ID ? [] : ['content']),
                    ],
                },
                include: [
                    ...this._defaultPfPlansRelation(),
                    ...(options?.authenticatedUser?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID
                        ? [
                              {
                                  model: this.database.models.PfPlanDailies,
                                  as: 'pf_plan_dailies',
                                  required: false,
                                  attributes: {
                                      exclude: ['deleted_at', 'pf_plan_id', 'created_at', 'updated_at'],
                                  },
                                  include: [...this._defaultPfPlanDailiesRelation(userPfPlan.user_id)],
                              },
                          ]
                        : []),
                ],
                order: [
                    ...(options?.authenticatedUser?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID
                        ? [
                              [{ model: this.database.models.PfPlanDailies, as: 'pf_plan_dailies' }, 'day', 'ASC'],
                              [
                                  { model: this.database.models.PfPlanDailies, as: 'pf_plan_dailies' },
                                  { model: this.database.models.PfPlanDailyContents, as: 'pf_plan_daily_contents' },
                                  'arrangement',
                                  'ASC',
                              ],
                          ]
                        : []),
                ],
                where: {
                    id: userPfPlan.pf_plan_id,
                },
            });

            pfPlan.photo = this.helper.generateAssetUrl(pfPlan.photo);

            if (pfPlan.dataValues.is_favorite !== undefined) {
                pfPlan.dataValues.is_favorite = Boolean(pfPlan.dataValues.is_favorite);
            }

            pfPlan.dataValues.user_pf_plan_progress_percentage = null;

            const userLatestPfPlanProgress = await this.database.models.UserPfPlanProgress.findOne({
                where: { pf_plan_id: userPfPlan.pf_plan_id, user_id: userPfPlan.user_id },
                order: [['updated_at', 'DESC']],
            });

            pfPlan.dataValues.user_pf_plan_progress_percentage = this._computePfPlanProgressPercentage(
                userLatestPfPlanProgress?.fulfilled,
                userLatestPfPlanProgress?.unfulfilled,
            );

            if (pfPlan.dataValues.pf_plan_dailies) {
                pfPlan.dataValues.pf_plan_dailies = pfPlan.dataValues.pf_plan_dailies.map((pfPlanDaily) => {
                    pfPlanDaily.dataValues.contents = pfPlanDaily.pf_plan_daily_contents.map((pfPlanDailyContent) => {
                        if (pfPlanDailyContent.dataValues.exercise) {
                            pfPlanDailyContent.dataValues.exercise.sets = pfPlanDailyContent.sets;

                            pfPlanDailyContent.dataValues.exercise.reps = pfPlanDailyContent.reps;

                            pfPlanDailyContent.dataValues.exercise.hold = pfPlanDailyContent.hold;

                            pfPlanDailyContent.dataValues.exercise.rest = pfPlanDailyContent.rest;

                            pfPlanDailyContent.dataValues.exercise.photo = this.helper.generateAssetUrl(pfPlanDailyContent.exercise?.photo);

                            pfPlanDailyContent.dataValues.exercise.video = this.helper.generateAssetUrl(pfPlanDailyContent.exercise?.video);
                        }

                        delete pfPlanDailyContent.dataValues.sets;

                        delete pfPlanDailyContent.dataValues.reps;

                        delete pfPlanDailyContent.dataValues.hold;

                        delete pfPlanDailyContent.dataValues.rest;

                        if (pfPlanDailyContent.dataValues.education) {
                            pfPlanDailyContent.dataValues.education.photo = this.helper.generateAssetUrl(pfPlanDailyContent.education?.photo);

                            pfPlanDailyContent.dataValues.education.media_upload = this.helper.generateAssetUrl(
                                pfPlanDailyContent.education?.media_upload,
                            );
                        }

                        pfPlanDailyContent.dataValues.content_progress = this._extractPfPlanDefaultContentProgress(
                            pfPlanDaily.day,
                            dayDifference,
                            pfPlanDailyContent.user_pf_plan_daily_progress[0],
                        );

                        delete pfPlanDailyContent.dataValues.user_pf_plan_daily_progress;

                        return pfPlanDailyContent;
                    });

                    const dayProgress = userPfPlanProgressObject?.[pfPlanDaily.day];

                    pfPlanDaily.dataValues.day_progress = this._extractPfPlanDefaultDailyProgress(pfPlanDaily.day, dayDifference, dayProgress);

                    delete pfPlanDaily.dataValues.pf_plan_daily_contents;

                    return pfPlanDaily;
                });
            }

            pfPlan.dataValues.start_at = startPlan;

            return pfPlan;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get pf plan progress details', error);
        }
    }

    /**
     * Get user pf plan dailies
     *
     * @param {number} userId User account id
     * @param {PfPlans} pfPlan PfPlans model instance
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If failed to get user pf plan dailies
     */
    async getUserPfPlanDailies(userId, pfPlan) {
        try {
            await pfPlan.reload({
                include: [
                    { association: 'status' },
                    {
                        association: 'user_pf_plan_progress',
                        required: false,
                        order: [['updated_at', 'DESC']],
                        where: { user_id: userId },
                    },
                    {
                        association: 'pf_plan_dailies',
                        include: [
                            {
                                association: 'pf_plan_daily_contents',
                                include: [
                                    { association: 'exercise', attributes: { exclude: ['content', 'description', 'how_to'] } },
                                    { association: 'education', attributes: { exclude: ['content', 'description'] } },
                                ],
                                separate: true,
                                order: [['arrangement', 'ASC']],
                            },
                            { association: 'user_pf_plan_progress', where: { user_id: userId, pf_plan_id: pfPlan.id }, required: false },
                            {
                                association: 'user_survey_question_answers',
                                where: {
                                    user_id: userId,
                                    day: this.database.literal('`pf_plan_dailies`.`day`'),
                                },
                                required: false,
                                attributes: ['id'],
                            },
                        ],
                        separate: true,
                        order: [['day', 'ASC']],
                    },
                ],
            });
            return pfPlan;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get user pf plan dailies', error);
        }
    }

    /**
     * Get user pf plan dailies contents
     *
     * @param {number} userId User account id
     * @param {PfPlans} pfPlan PfPlans model instance
     * @param {number} dailyId PF plan daily id
     * @returns {Promise<PfPlanDailies>} PfPlanDailies instance
     * @throws {InternalServerError} If failed to get user pf plan dailies contents
     */
    async getUserPfPlanDailiesContents(userId, pfPlan, dailyId) {
        try {
            return await this.database.models.PfPlanDailies.findOne({
                where: { pf_plan_id: pfPlan.id, id: dailyId },
                include: [
                    {
                        association: 'pf_plan_daily_contents',
                        include: [
                            { association: 'exercise' },
                            { association: 'education' },
                            { association: 'user_pf_plan_daily_progress', where: { user_id: userId }, required: false },
                        ],
                        separate: true,
                        order: [['arrangement', 'ASC']],
                    },
                    { association: 'user_pf_plan_progress', where: { user_id: userId, pf_plan_id: pfPlan.id }, required: false },
                ],
            });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get user pf plan dailies contents', error);
        }
    }

    /**
     * Get pf plan details including all exercises in it
     *
     * @param {number} userPfPlan UserPfPlans model instance
     * @returns {Promise<UserPfPlanProgress>} UserPfPlanProgress instance
     * @throws {InternalServerError} If failed to get PF plan progress statistics
     */
    async getPfPlanProgressStatistics(userPfPlan) {
        try {
            return await this.database.models.UserPfPlanProgress.findOne({
                attributes: ['fulfilled', 'unfulfilled', 'skipped'],
                where: { pf_plan_id: userPfPlan.pf_plan_id, user_id: userPfPlan.user_id },
                order: [['updated_at', 'DESC']],
            });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get PF plan progress statistics', error);
        }
    }

    /**
     * Check if PF plan daily exist using name
     *
     * @param {string} name PF plan daily name
     * @param {number=} id PF plan daily id to be exempt
     * @param {number=} pfPlanId PF plan id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check PF plan day name
     */
    async isPfPlanDailyNameExist(name, id, pfPlanId) {
        try {
            return Boolean(
                await this.database.models.PfPlanDailies.count({
                    where: { name: name, pf_plan_id: pfPlanId, ...(id && { id: { [Sequelize.Op.ne]: id } }) },
                }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check PF plan daily content name', error);
        }
    }

    /**
     * Check if PF plan daily exist using id
     *
     * @param {number} id PF plan daily id
     * @param {number=} pfPlanId PF plan id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check PF plan by id
     */
    async isPfPlanDailyExistById(id, pfPlanId) {
        try {
            return Boolean(
                await this.database.models.PfPlanDailies.count({ loggging: true, where: { id: id, ...(pfPlanId && { pf_plan_id: pfPlanId }) } }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check PF plan daily', error);
        }
    }

    /**
     * Check if PF plan daily content exist using id
     *
     * @param {number} id PF plan daily content id
     * @param {number=} pfPlanDailyId PF plan daily id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check PF plan daily content by id
     */
    async isPfPlanDailyContentExistById(id, pfPlanDailyId) {
        try {
            return Boolean(
                await this.database.models.PfPlanDailyContents.count({
                    where: { id: id, ...(pfPlanDailyId && { pf_plan_daily_id: pfPlanDailyId }) },
                }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check PF plan daily content', error);
        }
    }

    /**
     * Reset all paused PF plans progress that is passed retention period
     *
     * @returns {Promise<void>}
     * @throws {InternalServerError} If failed to reset PF plan progress elapsed retention period
     */
    async resetPfPlanProgressElapsedRetentionPeriod() {
        try {
            const userPfPlans = await this.database.models.UserPfPlans.findAll({
                attributes: {
                    exclude: [],
                },
                where: {
                    id: {
                        [Sequelize.Op.in]: Sequelize.literal(
                            `(${this.database.dialect.queryGenerator
                                .selectQuery('user_pf_plans', {
                                    attributes: [[Sequelize.fn('Max', Sequelize.col('id')), 'id']],
                                    group: ['user_id', 'pf_plan_id'],
                                })
                                .slice(0, -1)})`,
                        ),
                    },
                    created_at: {
                        [Sequelize.Op.lt]: new Date(
                            dateFns.format(dateFns.sub(new Date(), { days: PF_PLAN_PROGRESS_RETENTION_PERION_IN_DAYS }), DATE_FORMAT),
                        ),
                    },
                    reset_at: null,
                },
                paranoid: false,
            });

            if (userPfPlans.length === 0) return;

            await Promise.all(
                userPfPlans.map(async (userPfPlan) => {
                    await this.database.models.UserPfPlanProgress.destroy({
                        where: { user_id: userPfPlan.user_id, pf_plan_id: userPfPlan.pf_plan_id },
                    });

                    await this.database.models.UserPfPlanDailyProgress.destroy({
                        where: { user_id: userPfPlan.user_id, pf_plan_id: userPfPlan.pf_plan_id },
                    });

                    userPfPlan.reset_at = new Date();

                    await userPfPlan.save();
                }),
            );
        } catch (error) {
            this.logger.error('Failed to reset pf plan progress on elapsed retention period', error);

            throw new exceptions.InternalServerError('Failed to reset pf plan progress on elapsed retention period', error);
        }
    }

    /**
     * Get users daily PF plan reminder
     *
     * @returns {Promise<PfPlanDailies>} PfPlanDailies instance
     * @throws {InternalServerError} If failed to get daily PF plan reminder
     */
    async getUserDailyPfPlanReminder() {
        try {
            const utcTime = dateFns.format(new dateFnsUtc.UTCDate(), TIME_FORMAT);

            const enabledNotificationSettings = await this.database.models.UserNotificationSettings.findAll({
                where: { is_enable: true, time_utc: utcTime },
            });

            const usersDailyPfPlan = await Promise.all(
                enabledNotificationSettings.map(async (setting) => {
                    const userPfPlan = await this.database.models.UserPfPlans.findOne({
                        where: { user_id: setting.user_id },
                    });

                    if (!userPfPlan) {
                        return null;
                    }

                    const startDate = userPfPlan.created_at;

                    const currentDate = new dateFnsUtc.UTCDate();

                    const elapsedDays = dateFns.differenceInDays(dateFns.format(currentDate, DATE_FORMAT), dateFns.format(startDate, DATE_FORMAT));

                    const pfPlanDaily = await this.database.models.PfPlanDailies.findOne({
                        where: {
                            pf_plan_id: userPfPlan.pf_plan_id,
                            day: elapsedDays + 1,
                        },
                        raw: true,
                    });

                    if (!pfPlanDaily) {
                        return null;
                    }

                    return {
                        user_id: setting.user_id,
                        ...pfPlanDaily,
                    };
                }),
            );

            return usersDailyPfPlan.filter((dailyPfPlan) => dailyPfPlan !== null);
        } catch (error) {
            this.logger.error('Failed to get daily PF plan reminder', error);

            throw new exceptions.InternalServerError('Failed to get daily PF plan reminder', error);
        }
    }

    /**
     * Get personalized PF plan by user id
     *
     * @param {number} userId User account id
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If failed to get personalize PF plan
     */
    async getPfPlanByUserId(userId) {
        let pfPlan;
        try {
            pfPlan = await this.database.models.PfPlans.findOne({ where: { user_id: userId }, order: [['id', 'DESC']] });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get personalized PF plan', error);
        }

        if (!pfPlan) throw new exceptions.NotFound('No records found.');

        return pfPlan;
    }

    /**
     * Get list of user's pf plans versions
     *
     * @param {object} filter
     * @param {number} filter.userId User id
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.pageItems Number of items return per page
     * @returns {Promise<{
     * data: PfPlans[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Pf Plans isntance and pagination details
     * @throws {InternalServerError} If failed to get pf plans
     * @throws {NotFoundError} If no records found
     */
    async getUserPfPlanVersions(filter) {
        const options = {
            nest: true,
            subQuery: false,
            limit: filter.pageItems,
            offset: filter.page * filter.pageItems - filter.pageItems,
            attributes: {
                exclude: ['deleted_at', 'status_id', 'content'],
            },
            where: {
                user_id: filter.userId,
                deleted_at: {
                    [Sequelize.Op.not]: null,
                },
            },
            paranoid: false,
            order: [['id', 'DESC']],
        };

        let count;
        let rows;

        try {
            ({ count, rows } = await this.database.models.PfPlans.findAndCountAll(options));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get PF plans', error);
        }

        if (!rows.length) throw new exceptions.NotFound('No records found.');

        rows = rows.map((row) => {
            row.photo = this.helper.generateAssetUrl(row.photo);

            return row;
        });

        return {
            data: rows,
            page: filter.page,
            page_items: filter.pageItems,
            max_page: Math.ceil(count / filter.pageItems),
        };
    }

    /**
     * Get user recommended pf plan
     *
     * @param {number} userId User account id
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If ailed to get user recommended pf plan
     */
    async getUserRecommendedPfPlan(userId) {
        try {
            return await this.database.models.PfPlans.findOne({
                include: [{ association: 'user_recommended_pf_plan', where: { user_id: userId } }, { association: 'status' }],
                order: [['user_recommended_pf_plan', 'id', 'DESC']],
            });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get user recommended pf plan', error);
        }
    }

    /**
     * Get PF plan categories
     *
     * @returns {Promise<SurveyQuestionGroups[]>} SurveyQuestionGroups instance
     * @throws {InternalServerError} If failed to get pf plan categories
     */
    async getPfPlanCategories() {
        try {
            console.log(123);
            return await this.database.models.SurveyQuestionGroups.findAll({
                attributes: ['id', ['description', 'name']],
            });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get pf plan categories', error);
        }
    }
}
