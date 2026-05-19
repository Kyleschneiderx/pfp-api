import { Op, Sequelize } from 'sequelize';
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

export default class EducationService {
    constructor({ logger, database, helper, storage, notificationService, file, queryBuilder, customFilter }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.storage = storage;
        this.notificationService = notificationService;
        this.file = file;
        this.queryBuilder = queryBuilder;
        this.customFilter = customFilter;
    }

    /**
     * Upload files to s3 bucket
     *
     * @param {object} files
     * @param {object} files.photo Photo file
     * @param {object} files.media Video/Image file
     * @returns {Promise<{
     * photo: { originalFilename: string, fileName: string, path: string, s3: object } | undefined,
     * media: { originalFilename: string, fileName: string, path: string, s3: object } | undefined,
     * uploadedFilePaths: string[]
     * }>}
     */
    async _uploadFilesToS3(files) {
        try {
            if (files.photo) {
                files.photo.data = await this.file.resizeImage(files.photo.data, CONTENT_PHOTO_WIDTH, CONTENT_PHOTO_HEIGHT);
            }

            const storeResponse = await Promise.allSettled([
                ...((files.photo && [
                    this.storage.store(files.photo, EDUCATION_PHOTO_PATH, {
                        convertTo: 'webp',
                        s3: { bucket: process.env.S3_BUCKET_NAME },
                    }),
                ]) ?? [undefined]),
                ...((files.media && [
                    this.storage.store(files.media, EDUCATION_MEDIA_PATH, {
                        contentType: files.media.mimetype,
                        s3: { bucket: process.env.S3_BUCKET_NAME },
                    }),
                ]) ?? [undefined]),
            ]);

            let rejectedStore;

            const [photoStoreResponse, mediaStoreResponse] = storeResponse.map((response) => {
                if (response.status === 'rejected') rejectedStore = response;

                return response?.value ?? undefined;
            });

            const uploadedPaths = [photoStoreResponse?.path ?? [], mediaStoreResponse?.path ?? []].flat();

            if (rejectedStore) {
                this.logger.error('Failed to upload files on s3', rejectedStore.reason);

                await this.storage.delete(uploadedPaths, {
                    s3: { bucket: process.env.S3_BUCKET_NAME },
                });

                throw new exceptions.InternalServerError('Failed to upload files on s3', rejectedStore.reason);
            }

            return {
                photo: photoStoreResponse,
                media: mediaStoreResponse,
                uploadedFilePaths: uploadedPaths,
            };
        } catch (error) {
            throw new exceptions.InternalServerError('Failed to process files', error);
        }
    }

    /**
     * Create education
     *
     * @param {object} data
     * @param {string} data.title Education title
     * @param {number[]=} data.category_id Category id
     * @param {string} data.description Education description
     * @param {string} data.content Education content
     * @param {number} data.status_id Education status id
     * @param {number=} data.reference_pf_plan_id Education reference PF plan id
     * @param {object} data.photo Education photo
     * @param {object} data.media_url Education media URL. Video/Image
     * @param {object} data.media_upload Education media upload. Video/Image
     * @returns {Promise<Educations>} Educations model instance
     * @throws {InternalServerError} If failed to create education
     */
    async create(data) {
        const t = await this.database.transaction();

        try {
            const education = await this.database.models.Educations.create(
                {
                    ...data,
                    photo: JSON.stringify(data.photo),
                    media_upload: JSON.stringify(data.media_upload),
                },
                { transaction: t },
            );

            if (data.category_id?.length > 0) {
                await this.database.models.ContentCategories.bulkCreate(
                    data.category_id.map((id) => ({ category_id: id, content_id: education.id, content_type: CONTENT_CATEGORIES_TYPE.EDUCATION })),
                    { transaction: t },
                );
            }

            if (education.status_id === PUBLISHED_EDUCATION_STATUS_ID) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_EDUCATION,
                    reference: JSON.stringify({ id: String(education.id), title: education.title }),
                });
            }

            await t.commit();

            return education;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to create education.', error);

            throw new exceptions.InternalServerError('Failed to create education', error);
        }
    }

    /**
     * Update education
     *
     * @param {Educations} education Education model instance}
     * @param {object} data
     * @param {string=} data.title Education title
     * @param {number[]=} data.category_id Survey question group id
     * @param {string=} data.description Education description
     * @param {string=} data.content Education content
     * @param {object=} data.photo Education photo
     * @param {number=} data.status_id Education status id
     * @param {number=} data.reference_pf_plan_id Education reference PF plan id
     * @param {object=} data.media_url Education media URL. Video/Image
     * @param {object=} data.media_upload Education media upload. Video/Image
     * @returns {Promise<Educations>} Educations model instance
     * @throws {InternalServerError} If failed to update education
     */
    async update(education, data) {
        const t = await this.database.transaction();

        try {
            const oldStatus = education.status_id;

            await education.update(
                {
                    ...data,
                    photo: JSON.stringify(data.photo),
                    media_upload: JSON.stringify(data.media_upload),
                },
                {
                    transaction: t,
                },
            );

            if (data.category_id?.length > 0) {
                await this.database.models.ContentCategories.destroy(
                    {
                        force: true,
                        where: { content_id: education.id, content_type: CONTENT_CATEGORIES_TYPE.EDUCATION },
                    },
                    { transaction: t },
                );

                await this.database.models.ContentCategories.bulkCreate(
                    data.category_id.map((id) => ({ category_id: id, content_id: education.id, content_type: CONTENT_CATEGORIES_TYPE.EDUCATION })),
                    { transaction: t },
                );
            }

            if (oldStatus === DRAFT_EDUCATION_STATUS_ID && data.status_id === PUBLISHED_EDUCATION_STATUS_ID) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_EDUCATION,
                    reference: JSON.stringify({ id: String(education.id), title: education.title }),
                });
            }

            await t.commit();

            return education;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to update education.', error);

            throw new exceptions.InternalServerError('Failed to update education', error);
        }
    }

    /**
     * Get list of educations
     *
     * @param {object} filter
     * @param {object} filter.auth Authenticated payload
     * @param {string=} filter.id Education id
     * @param {string=} filter.title Education title
     * @param {string=} filter.status_id Education status id
     * @param {boolean=} filter.favorite Educations in favorite list
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.page_items Number of items return per page
     * @returns {Promise<{
     * data: Educations[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Educations isntance and pagination details
     * @throws {InternalServerError} If failed to get educations
     * @throws {NotFoundError} If no records found
     */
    async list(filter) {
        const builder = this.queryBuilder.init(filter);
        try {
            const list = builder.paginateResult(
                await this.database.models.Educations.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    distinct: true,
                    attributes: {
                        exclude: ['content'],
                    },
                    ...builder.allowedInclude([
                        'status',
                        ['categories', () => ({ through: { as: 'content_categories' } })],
                        [
                            'user_favorite_educations',
                            () => ({
                                where: {
                                    user_id: filter.auth.user_id,
                                    ...(filter.favorite ? { is_favorite: filter.favorite } : {}),
                                },
                                required: !!filter.favorite,
                            }),
                        ],
                    ]),
                    where: {
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter({ field: 'title', op: 'substring' }),
                        ...builder.allowedFilter('status_id'),
                        ...this.customFilter.providerScope(filter.auth),
                        ...(filter.is_own !== undefined ? { provider_id: filter.is_own ? { [Op.ne]: null } : null } : {}),
                        ...(filter.where ?? {}),
                    },
                    ...builder.allowedSort(['id', 'title']),
                    ...builder.allowedPaginate(),
                }),
            );

            if (!list.data.length) throw new exceptions.NotFound('No records found.');

            return list;
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get educations', error);
        }
    }

    /**
     * Get education details
     *
     * @param {Educations} education Education model instance
     * @returns {Promise<Educations>} Educations model instance
     * @throws {InternalServerError} If failed to get educations
     */
    async detail(education) {
        try {
            education.shareInfo = async (userId) => {
                const [user, selectPfPlan] = await Promise.all([
                    this.database.models.Users.findOne({
                        where: {
                            id: userId,
                        },
                    }),
                    this.database.models.UserPfPlans.findOne({
                        where: {
                            user_id: userId,
                        },
                    }),
                ]);

                return {
                    user_type_id: user?.type_id ?? null,
                    selected_pf_plan_id: selectPfPlan?.pf_plan_id ?? null,
                };
            };

            return education;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get education details', error);
        }
    }

    /**
     * Remove education
     *
     * @param {Educations} education Education
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to remove education
     */
    async remove(education) {
        try {
            return await education.destroy();
        } catch (error) {
            this.logger.error('Failed to remove education', error);

            throw new exceptions.InternalServerError('Failed to remove education', error);
        }
    }

    /**
     * Check if education exist using id
     *
     * @param {number} id Education id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check education by id
     */
    async isEducationExistById(id) {
        try {
            return Boolean(await this.database.models.Educations.count({ where: { id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check education', error);
        }
    }

    /**
     * Check if published education exist using id
     *
     * @param {number} id Education id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check education by id
     */
    async isPublishedEducationExistById(id) {
        try {
            return Boolean(await this.database.models.Educations.count({ where: { id: id, status_id: PUBLISHED_EDUCATION_STATUS_ID } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check published education', error);
        }
    }

    /**
     * Update user education favorite status
     *
     * @param {number} userId User account id
     * @param {number} educationId Education id
     * @param {boolean} favoriteStatus Education favorite status
     * @throws {InternalServerError} If failed to update favorite educations
     * @returns {Promise<UserFavoriteEducations>} UserFavoriteEducations instance
     */
    async updateUserFavoriteEducations(userId, educationId, favoriteStatus) {
        try {
            const [favorite] = await this.database.models.UserFavoriteEducations.findOrCreate({
                where: {
                    user_id: userId,
                    education_id: educationId,
                },
                defaults: {
                    user_id: userId,
                    education_id: educationId,
                    is_favorite: favoriteStatus,
                },
            });

            if (favorite) {
                favorite.is_favorite = favoriteStatus;

                await favorite.save();
            }

            return favorite;
        } catch (error) {
            this.logger.error('Failed to update favorite educations.', error);

            throw new exceptions.InternalServerError('Failed to update favorite educations.', error);
        }
    }

    /**
     * Check if favorite education exist using id
     *
     * @param {number} id Education id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check favorite education by id
     */
    async isFavoriteEducationExistById(id, userId) {
        try {
            return Boolean(
                await this.database.models.UserFavoriteEducations.count({
                    where: { education_id: id, is_favorite: FAVORITE_EDUCATION_STATUS, user_id: userId },
                }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check favorite education', error);
        }
    }

    /**
     * Check if education exist using title
     *
     * @param {string} title Education title
     * @param {number=} id Education id to be exempt
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check education by title
     */
    async isEducationTitleExist(title, id) {
        try {
            return Boolean(await this.database.models.Educations.count({ where: { title: title, ...(id && { id: { [Sequelize.Op.ne]: id } }) } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check education', error);
        }
    }

    /**
     * Check if education is associated with PF plan
     *
     * @param {number} id Education id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check education association with PF plan
     */
    async isEducationAssociatedWithPfPlan(id) {
        try {
            return Boolean(await this.database.models.PfPlanDailyContents.count({ where: { education_id: id } }));
        } catch (error) {
            this.logger.error('Failed to check education association with PF plan', error);

            throw new exceptions.InternalServerError('Failed to check education association with PF plan', error);
        }
    }
}
