import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Op, Sequelize } from 'sequelize';
import * as dateFns from 'date-fns';
import * as dateFnsUtc from '@date-fns/utc';
import { v4 as uuid } from 'uuid';
import {
    PFPLAN_PHOTO_PATH,
    PFPLAN_MEDIA_PATH,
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

const pfPlanDefaultPhotoPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../templates/assets/pf-plan-default.png');

let pfPlanDefaultPhotoCache;

function getDefaultPfPlanPhotoFile() {
    if (!pfPlanDefaultPhotoCache) {
        const data = fs.readFileSync(pfPlanDefaultPhotoPath);
        pfPlanDefaultPhotoCache = {
            raw: data,
            mimetype: 'image/png',
            name: 'pf-plan-default.png',
            md5: crypto.createHash('md5').update(data).digest('hex'),
        };
    }

    const data = Buffer.from(pfPlanDefaultPhotoCache.raw);

    return {
        name: pfPlanDefaultPhotoCache.name,
        data,
        size: data.length,
        encoding: '7bit',
        tempFilePath: '',
        truncated: false,
        mimetype: pfPlanDefaultPhotoCache.mimetype,
        md5: pfPlanDefaultPhotoCache.md5,
        mv: (filePath, callback) => {
            const dir = path.dirname(filePath);
            if (dir !== '.' && dir !== '') {
                fs.mkdirSync(dir, { recursive: true });
            }
            if (typeof callback === 'function') {
                fs.writeFile(filePath, data, callback);
                return undefined;
            }
            return new Promise((resolve, reject) => {
                fs.writeFile(filePath, data, (err) => {
                    if (err) reject(err);
                    else resolve();
                });
            });
        },
    };
}

function shouldUseDefaultPfPlanPhoto(photo) {
    if (photo == null || photo === '') return true;
    if (typeof photo !== 'object') return true;
    const raw = photo.data;
    if (raw == null) return true;
    const len = Buffer.isBuffer(raw) ? raw.length : raw.byteLength;
    return !len;
}

export default class PfPlanService {
    constructor({ logger, database, helper, storage, notificationService, file, queryBuilder, awsStorage, customFilter }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.storage = storage;
        this.notificationService = notificationService;
        this.file = file;
        this.queryBuilder = queryBuilder;
        this.awsStorage = awsStorage;
        this.customFilter = customFilter;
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
     * Plan-level fields only. To attach dailies after creation, use the per-daily
     * endpoints (POST /admin/pf-plans/:pfPlan/dailies).
     *
     * When `user_id` is provided together with `reference_pf_plan_id`, the dailies
     * of the reference plan are cloned into the new plan automatically.
     *
     * @param {object} data
     * @param {number=} data.user_id User id where PF plan to be attached
     * @param {number=} data.reference_pf_plan_id Source plan whose dailies are cloned (requires user_id)
     * @param {string} data.name PF plan name
     * @param {string} data.description PF plan description
     * @param {number[]} data.category_id Survey question group id
     * @param {boolean} data.is_custom PF plan custom state
     * @param {string} data.content PF plan content
     * @param {number} data.status_id PF plan status id
     * @param {object} data.photo PF plan photo
     * @param {string=} data.media_url PF plan media URL
     * @param {object=} data.media_upload PF plan media upload file
     * @returns {Promise<PfPlans>} PfPlans instance
     * @throws {InternalServerError} If failed to create PF plan
     */
    async create(data) {
        if (shouldUseDefaultPfPlanPhoto(data.photo)) {
            data.photo = getDefaultPfPlanPhotoFile();
        }

        const { reference_pf_plan_id, ...planData } = data;

        const t = await this.database.transaction();
        try {
            const pfPlan = await this.database.models.PfPlans.create(
                {
                    ...planData,
                    is_premium: true,
                    photo: JSON.stringify(planData.photo),
                    media_upload: JSON.stringify(planData.media_upload),
                    content_categories: planData?.category_id?.map((id) => ({
                        category_id: id,
                        content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN,
                    })),
                },
                {
                    transaction: t,
                    include: [{ association: 'content_categories' }],
                },
            );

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

                if (reference_pf_plan_id) {
                    await this._clonePfPlanDailiesFromDb({
                        sourcePfPlanId: reference_pf_plan_id,
                        destinationPfPlanId: pfPlan.id,
                        transaction: t,
                    });
                }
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
        let mediaStoreResponse;
        try {
            if (shouldUseDefaultPfPlanPhoto(data.photo)) {
                data.photo = getDefaultPfPlanPhotoFile();
            }

            if (data.photo) {
                data.photo.data = await this.file.resizeImage(data.photo?.data, CONTENT_PHOTO_WIDTH, CONTENT_PHOTO_HEIGHT);
            }

            storeResponse = await this.storage.store(data.photo, PFPLAN_PHOTO_PATH, {
                convertTo: 'webp',
                s3: { bucket: process.env.S3_BUCKET_NAME },
            });

            if (data.media_upload) {
                mediaStoreResponse = await this.storage.store(data.media_upload, PFPLAN_MEDIA_PATH, {
                    contentType: data.media_upload.mimetype,
                    s3: { bucket: process.env.S3_BUCKET_NAME },
                });
            }

            const pfPlanInfo = await this.database.transaction(async (transaction) => {
                const pfPlan = await this.database.models.PfPlans.create(
                    {
                        name: data.name,
                        description: data.description,
                        content: data.content,
                        photo: storeResponse?.path ? storeResponse?.path : null,
                        media_url: data.media_url ?? null,
                        media_upload: mediaStoreResponse?.path ? mediaStoreResponse.path : null,
                        user_id: data.userId,
                        is_premium: true,
                        is_custom: data.isCustom,
                        status_id: data.statusId,
                    },
                    { transaction: transaction },
                );

                pfPlan.photo = this.helper.generateAssetUrl(pfPlan.photo);

                pfPlan.media_upload = this.helper.generateAssetUrl(pfPlan.media_upload);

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
            const rollbackUploads = [];
            if (storeResponse?.path) {
                rollbackUploads.push(this.storage.delete(storeResponse.path, { s3: { bucket: process.env.S3_BUCKET_NAME } }));
            }
            if (mediaStoreResponse?.path) {
                rollbackUploads.push(this.storage.delete(mediaStoreResponse.path, { s3: { bucket: process.env.S3_BUCKET_NAME } }));
            }
            if (rollbackUploads.length) {
                await Promise.all(rollbackUploads);
            }

            this.logger.error('Failed to create PF plan.', error);

            throw new exceptions.InternalServerError('Failed to create PF plan', error);
        }
    }

    /**
     * Clone all dailies, contents, and forms from a source plan id into a destination plan id.
     *
     * Used by the version-fork branch in `update()`. The source rows are NOT touched here —
     * the caller is responsible for destroying them after the clone (preserves the legacy
     * version-archive behavior).
     *
     * @param {{ sourcePfPlanId: number, destinationPfPlanId: number, transaction }} args
     * @returns {Promise<void>}
     */
    _clonePfPlanDailiesFromDb = async ({ sourcePfPlanId, destinationPfPlanId, transaction }) => {
        const sourceDailies = await this.database.models.PfPlanDailies.findAll({
            where: { pf_plan_id: sourcePfPlanId },
            include: [
                {
                    association: 'pf_plan_daily_contents',
                    separate: true,
                    order: [['arrangement', 'ASC']],
                },
                { association: 'pf_plan_daily_forms' },
            ],
            transaction,
        });

        for (const sourceDaily of sourceDailies) {
            const newDaily = await this.database.models.PfPlanDailies.create(
                {
                    pf_plan_id: destinationPfPlanId,
                    day: sourceDaily.day,
                    name: sourceDaily.name,
                    requires_pfdi_update: sourceDaily.requires_pfdi_update,
                },
                { transaction },
            );

            for (const sourceContent of sourceDaily.pf_plan_daily_contents ?? []) {
                await this.database.models.PfPlanDailyContents.create(
                    {
                        pf_plan_id: destinationPfPlanId,
                        pf_plan_daily_id: newDaily.id,
                        arrangement: sourceContent.arrangement,
                        exercise_id: sourceContent.exercise_id,
                        sets: sourceContent.sets,
                        reps: sourceContent.reps,
                        hold: sourceContent.hold,
                        rest: sourceContent.rest,
                        education_id: sourceContent.education_id,
                    },
                    { transaction },
                );
            }

            for (const sourceForm of sourceDaily.pf_plan_daily_forms ?? []) {
                await this.database.models.PfPlanDailyForms.create(
                    {
                        pf_plan_daily_id: newDaily.id,
                        custom_form_id: sourceForm.custom_form_id,
                    },
                    { transaction },
                );
            }
        }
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
     * @param {string=} data.media_url PF plan media URL
     * @param {object=} data.media_upload PF plan media upload file
     * @returns {Promise<PfPlans>} PF plans model instance
     * @throws {InternalServerError} If failed to update pf plan
     *
     * Plan-level fields only. Daily lifecycle (create/update/reorder/remove) lives on the
     * per-daily endpoints. When a user-owned plan is published, the version-fork branch
     * clones the source plan's dailies/contents/forms from the DB into the new version.
     */
    async update(pfPlan, data) {
        const t = await this.database.transaction();

        try {
            const sourcePfPlanId = pfPlan.id;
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
                media_upload: data.media_upload ? JSON.stringify(data.media_upload) : pfPlan.media_upload,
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

            if (versionControlledPfPlanId) {
                await this._clonePfPlanDailiesFromDb({
                    sourcePfPlanId,
                    destinationPfPlanId: pfPlan.id,
                    transaction: t,
                });

                const archivedDailyIds = (
                    await this.database.models.PfPlanDailies.findAll({
                        where: { pf_plan_id: versionControlledPfPlanId },
                        attributes: ['id'],
                        transaction: t,
                    })
                ).map((row) => row.id);

                await this.database.models.PfPlanDailyContents.destroy({
                    where: { pf_plan_id: versionControlledPfPlanId },
                    transaction: t,
                });

                if (archivedDailyIds.length) {
                    await this.database.models.PfPlanDailyForms.destroy({
                        where: { pf_plan_daily_id: archivedDailyIds },
                        transaction: t,
                    });
                }

                await this.database.models.PfPlanDailies.destroy({
                    where: { pf_plan_id: versionControlledPfPlanId },
                    transaction: t,
                });

                await this.database.models.PfPlans.destroy({
                    where: { id: versionControlledPfPlanId },
                    transaction: t,
                });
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
                        ...this.customFilter.providerScope(filter.auth),
                        ...(filter.is_own !== undefined ? { provider_id: filter.is_own ? { [Op.ne]: null } : null } : {}),
                        ...(filter.where ?? {}),
                    },
                    paranoid: !filter.with_archive ?? true,
                    ...builder.allowedSort(['id', 'trimester']),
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

            let newMediaUploadPath = null;

            if (pfPlan.photo) {
                const fileStat = await this.awsStorage.stat(pfPlan.photo);
                const fileExtension = this.file.getExtensionByMimeType(fileStat.mimeType);
                const fileName = `${uuid()}.${fileExtension}`;
                newFilePath = `${PFPLAN_PHOTO_PATH}/${fileName}`;

                await this.awsStorage.copyFile(pfPlan.photo, newFilePath);
            }

            if (pfPlan.media_upload) {
                const mediaStat = await this.awsStorage.stat(pfPlan.media_upload);
                const mediaExtension = this.file.getExtensionByMimeType(mediaStat.mimeType);
                const mediaFileName = `${uuid()}.${mediaExtension}`;
                newMediaUploadPath = `${PFPLAN_MEDIA_PATH}/${mediaFileName}`;

                await this.awsStorage.copyFile(pfPlan.media_upload, newMediaUploadPath);
            }

            const newPfPlan = await this.database.models.PfPlans.create(
                {
                    name: `${pfPlan.name} Duplicate`,
                    description: pfPlan.description,
                    content: pfPlan.content,
                    photo: newFilePath,
                    media_url: pfPlan.media_url,
                    media_upload: newMediaUploadPath,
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
     * List PF plan dailies for admin (paginated)
     *
     * @param {number} pfPlanId PF plan id
     * @param {object} filter Query filters and pagination
     * @returns {Promise<{ data: PfPlanDailies[], page: number, page_items: number, max_page: number }>}
     * @throws {NotFound} If no records found
     * @throws {InternalServerError} If query fails
     */
    async listPfPlanDailies(pfPlanId, filter) {
        const builder = this.queryBuilder.init(filter);

        const sortClause = filter.sort?.length > 0 ? builder.allowedSort(['id', 'day']) : { order: [['day', 'ASC']] };

        try {
            const list = builder.paginateResult(
                await this.database.models.PfPlanDailies.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    distinct: true,
                    where: {
                        pf_plan_id: pfPlanId,
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                        ...builder.allowedFilter('day'),
                    },
                    paranoid: !filter.with_archive ?? true,
                    include: [
                        {
                            association: 'pf_plan_daily_contents',
                            include: [{ association: 'exercise' }, { association: 'education' }],
                            separate: true,
                            order: [['arrangement', 'ASC']],
                        },
                        { association: 'custom_forms' },
                    ],
                    ...sortClause,
                    ...builder.allowedPaginate(),
                }),
            );

            if (!list.data.length) throw new exceptions.NotFound('No records found.');

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            if (error instanceof exceptions.NotFound) throw error;

            throw new exceptions.InternalServerError('Failed to get PF plan dailies', error);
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
     * Get PF plan daily with contents and forms (admin)
     *
     * @param {number} pfPlanId PF plan id
     * @param {number} dailyId PF plan daily id
     * @returns {Promise<PfPlanDailies>}
     * @throws {NotFound} If daily does not exist
     * @throws {InternalServerError} If query fails
     */
    async getPfPlanDailyDetails(pfPlanId, dailyId) {
        try {
            const daily = await this.database.models.PfPlanDailies.findOne({
                where: { id: dailyId, pf_plan_id: pfPlanId },
                include: [
                    {
                        association: 'pf_plan_daily_contents',
                        include: [{ association: 'exercise' }, { association: 'education' }],
                        separate: true,
                        order: [['arrangement', 'ASC']],
                    },
                    { association: 'custom_forms' },
                ],
            });

            if (!daily) throw new exceptions.NotFound('No record found');

            return daily;
        } catch (error) {
            this.logger.error(error.message, error);

            if (error instanceof exceptions.NotFound) throw error;

            throw new exceptions.InternalServerError('Failed to get PF plan daily', error);
        }
    }

    /**
     * Create a PF plan daily (admin)
     *
     * Payload matches pf plan create/update format (single daily entry).
     *
     * @param {number} pfPlanId PF plan id
     * @param {object} daily
     * @param {number} daily.day
     * @param {string} daily.name
     * @param {boolean=} daily.requires_pfdi_update
     * @param {number[]=} daily.custom_form_ids
     * @param {Array} daily.contents
     * @returns {Promise<PfPlanDailies>}
     */
    async createPfPlanDaily(pfPlanId, daily) {
        const t = await this.database.transaction();

        try {
            const createdDaily = await this.database.models.PfPlanDailies.create(
                {
                    pf_plan_id: pfPlanId,
                    day: daily.day,
                    name: daily.name,
                    requires_pfdi_update: daily.requires_pfdi_update || false,
                },
                { transaction: t },
            );

            let arrangement = 0;
            await Promise.all(
                (daily.contents ?? []).map((content) => {
                    arrangement += 1;
                    return this.database.models.PfPlanDailyContents.create(
                        {
                            pf_plan_id: pfPlanId,
                            pf_plan_daily_id: createdDaily.id,
                            arrangement,
                            exercise_id: content.exercise_id,
                            sets: content.sets,
                            reps: content.reps,
                            hold: content.hold,
                            rest: content.rest,
                            education_id: content.education_id,
                        },
                        { transaction: t },
                    );
                }),
            );

            if (daily.custom_form_ids && Array.isArray(daily.custom_form_ids)) {
                await Promise.all(
                    daily.custom_form_ids.map((fid) =>
                        this.database.models.PfPlanDailyForms.create({ pf_plan_daily_id: createdDaily.id, custom_form_id: fid }, { transaction: t }),
                    ),
                );
            }

            await t.commit();

            return await this.getPfPlanDailyDetails(pfPlanId, createdDaily.id);
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);
            throw new exceptions.InternalServerError('Failed to create PF plan daily', error);
        }
    }

    /**
     * Update a PF plan daily (admin)
     *
     * Payload matches pf plan create/update format (single daily entry).
     *
     * @param {number} pfPlanId PF plan id
     * @param {number} dailyId PF plan daily id
     * @param {object} daily
     * @returns {Promise<PfPlanDailies>}
     */
    async updatePfPlanDaily(pfPlanId, dailyId, daily) {
        const t = await this.database.transaction();

        try {
            const existing = await this.database.models.PfPlanDailies.findOne({
                where: { id: dailyId, pf_plan_id: pfPlanId },
                transaction: t,
            });
            if (!existing) throw new exceptions.NotFound('No record found');

            await existing.update(
                {
                    day: daily.day,
                    name: daily.name,
                    requires_pfdi_update: daily.requires_pfdi_update || false,
                },
                { transaction: t },
            );

            const existingContents = await this.database.models.PfPlanDailyContents.findAll({
                where: { pf_plan_id: pfPlanId, pf_plan_daily_id: dailyId },
                transaction: t,
            });

            const incomingIds = (daily.contents ?? []).map((c) => Number(c.content_id)).filter((id) => Number.isFinite(id) && id > 0);

            const toRemove = existingContents.filter((c) => !incomingIds.includes(c.id)).map((c) => c.id);
            if (toRemove.length) {
                await this.database.models.PfPlanDailyContents.destroy({ where: { id: toRemove } }, { transaction: t });
            }

            let arrangement = 0;
            for (const content of daily.contents ?? []) {
                arrangement += 1;
                const payload = {
                    pf_plan_id: pfPlanId,
                    pf_plan_daily_id: dailyId,
                    arrangement,
                    exercise_id: content.exercise_id,
                    sets: content.sets,
                    reps: content.reps,
                    hold: content.hold,
                    rest: content.rest,
                    education_id: content.education_id,
                };

                if (content.content_id) {
                    await this.database.models.PfPlanDailyContents.upsert({ id: content.content_id, ...payload }, { transaction: t });
                } else {
                    await this.database.models.PfPlanDailyContents.create(payload, { transaction: t });
                }
            }

            if (daily.custom_form_ids && Array.isArray(daily.custom_form_ids)) {
                await this.database.models.PfPlanDailyForms.destroy({ where: { pf_plan_daily_id: dailyId }, transaction: t });
                await Promise.all(
                    daily.custom_form_ids.map((fid) =>
                        this.database.models.PfPlanDailyForms.create({ pf_plan_daily_id: dailyId, custom_form_id: fid }, { transaction: t }),
                    ),
                );
            }

            await t.commit();

            return await this.getPfPlanDailyDetails(pfPlanId, dailyId);
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);

            if (error instanceof exceptions.NotFound) throw error;

            throw new exceptions.InternalServerError('Failed to update PF plan daily', error);
        }
    }

    /**
     * Remove a PF plan daily (admin)
     *
     * Soft-deletes the daily and cascades destroy to its contents and forms.
     *
     * @param {number} pfPlanId PF plan id
     * @param {number} dailyId PF plan daily id
     * @returns {Promise<PfPlanDailies>} Removed daily instance
     * @throws {NotFound} If daily does not exist
     * @throws {InternalServerError} If failed to remove PF plan daily
     */
    async removePfPlanDaily(pfPlanId, dailyId) {
        const t = await this.database.transaction();

        try {
            const daily = await this.database.models.PfPlanDailies.findOne({
                where: { id: dailyId, pf_plan_id: pfPlanId },
                transaction: t,
            });

            if (!daily) throw new exceptions.NotFound('No record found');

            await daily.destroy({ transaction: t });
            await this.database.models.PfPlanDailyContents.destroy({
                where: { pf_plan_daily_id: dailyId, pf_plan_id: pfPlanId },
                transaction: t,
            });
            await this.database.models.PfPlanDailyForms.destroy({
                where: { pf_plan_daily_id: dailyId },
                transaction: t,
            });

            await t.commit();

            return daily;
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);

            if (error instanceof exceptions.NotFound) throw error;

            throw new exceptions.InternalServerError('Failed to remove PF plan daily', error);
        }
    }

    /**
     * Change the order (day) of a PF plan daily (admin)
     *
     * Moves the target daily to `newDay` and shifts the dailies between
     * the old and new positions so that days remain a contiguous sequence.
     *
     * @param {number} pfPlanId PF plan id
     * @param {number} dailyId PF plan daily id
     * @param {number} newDay Target day position
     * @returns {Promise<PfPlanDailies>} Updated daily with details
     * @throws {NotFound} If daily does not exist
     * @throws {InternalServerError} If failed to reorder PF plan daily
     */
    async reorderPfPlanDaily(pfPlanId, dailyId, newDay) {
        const t = await this.database.transaction();

        try {
            const daily = await this.database.models.PfPlanDailies.findOne({
                where: { id: dailyId, pf_plan_id: pfPlanId },
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            if (!daily) throw new exceptions.NotFound('No record found');

            const dailyCount = await this.database.models.PfPlanDailies.count({
                where: { pf_plan_id: pfPlanId },
                transaction: t,
            });

            if (newDay > dailyCount) {
                throw new exceptions.BadRequest(`Day must be between 1 and ${dailyCount}.`);
            }

            const oldDay = daily.day;

            if (oldDay !== newDay) {
                if (newDay > oldDay) {
                    await this.database.models.PfPlanDailies.update(
                        { day: Sequelize.literal('day - 1') },
                        {
                            where: {
                                pf_plan_id: pfPlanId,
                                id: { [Sequelize.Op.ne]: dailyId },
                                day: { [Sequelize.Op.gt]: oldDay, [Sequelize.Op.lte]: newDay },
                            },
                            transaction: t,
                        },
                    );
                } else {
                    await this.database.models.PfPlanDailies.update(
                        { day: Sequelize.literal('day + 1') },
                        {
                            where: {
                                pf_plan_id: pfPlanId,
                                id: { [Sequelize.Op.ne]: dailyId },
                                day: { [Sequelize.Op.gte]: newDay, [Sequelize.Op.lt]: oldDay },
                            },
                            transaction: t,
                        },
                    );
                }

                await daily.update({ day: newDay }, { transaction: t });
            }

            await t.commit();

            return await this.getPfPlanDailyDetails(pfPlanId, dailyId);
        } catch (error) {
            await t.rollback();
            this.logger.error(error.message, error);

            if (error instanceof exceptions.NotFound || error instanceof exceptions.BadRequest) throw error;

            throw new exceptions.InternalServerError('Failed to reorder PF plan daily', error);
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
            return await this.database.models.SurveyQuestionGroups.findAll({
                attributes: ['id', ['value', 'name'], 'description'],
            });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get pf plan categories', error);
        }
    }
}
