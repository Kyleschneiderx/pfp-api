import { Visibility } from '@flystorage/file-storage';
import file from '../../utils/file.js';
import storage from '../../common/aws-storage/index.js';
import { CONTENT_PHOTO_HEIGHT, CONTENT_PHOTO_WIDTH, PFPLAN_PHOTO_PATH, PFPLAN_MEDIA_PATH, CONTENT_CATEGORIES_TYPE } from '../../constants/index.js';

export default (sequelize, DataTypes) => {
    const handleUpload = async (instance) => {
        const [photo, media] = await Promise.all([
            file.prepareUpload(instance.photo, { resize: { width: CONTENT_PHOTO_WIDTH, height: CONTENT_PHOTO_HEIGHT } }),
            file.prepareUpload(instance.media_upload),
        ]);

        const uploads = [];

        instance._originalDataValues = { ...instance._previousDataValues };

        if (photo) {
            instance.photo = `${PFPLAN_PHOTO_PATH}/${photo.upload.filename}`;
            uploads.push(storage.write(instance.photo, photo.upload.data, { mimeType: photo.upload.mimetype, visibility: Visibility.PRIVATE }));
        }

        if (media) {
            instance.media_upload = `${PFPLAN_MEDIA_PATH}/${media.upload.filename}`;
            uploads.push(
                storage.write(instance.media_upload, media.upload.data, { mimeType: media.upload.mimetype, visibility: Visibility.PRIVATE }),
            );
        }

        if (uploads.length) {
            await Promise.all(uploads);
        }
    };
    const handleUpdateUpload = async (instance) => {
        const toRemove = [];

        const originalValues = instance._originalDataValues;

        if (instance.changed('photo') && instance.photo && originalValues.photo) {
            toRemove.push(storage.deleteFile(originalValues.photo));
        }

        if (instance.changed('media_upload') && instance.media_upload && originalValues.media_upload) {
            toRemove.push(storage.deleteFile(originalValues.media_upload));
        }

        if (toRemove.length) {
            await Promise.all(toRemove);
        }
    };
    const handleDestroyUpload = async (instance) => {
        const toRemove = [];

        if (instance.photo) {
            toRemove.push(storage.deleteFile(instance.photo));
        }

        if (instance.media_upload) {
            toRemove.push(storage.deleteFile(instance.media_upload));
        }

        if (toRemove.length) {
            await Promise.all(toRemove);
        }
    };
    const model = sequelize.define(
        'PfPlans',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            name: {
                type: DataTypes.STRING(300),
            },
            description: {
                type: DataTypes.TEXT,
            },
            trimester: {
                type: DataTypes.INTEGER,
            },
            content: {
                type: DataTypes.TEXT('long'),
            },
            photo: {
                type: DataTypes.STRING(300),
            },
            media_url: {
                type: DataTypes.STRING(300),
            },
            media_upload: {
                type: DataTypes.STRING(300),
            },
            user_id: {
                type: DataTypes.INTEGER,
                comment: 'see users table',
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            provider_id: {
                type: DataTypes.INTEGER,
                comment: 'see users table — provider who owns this content; null for public content',
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            is_premium: {
                type: DataTypes.BOOLEAN,
            },
            is_custom: {
                type: DataTypes.BOOLEAN,
            },
            status_id: {
                type: DataTypes.INTEGER,
                comment: 'see statuses table',
                references: {
                    model: 'statuses',
                    key: 'id',
                },
            },
            created_at: {
                type: DataTypes.DATE,
            },
            updated_at: {
                type: DataTypes.DATE,
            },
            deleted_at: {
                type: DataTypes.DATE,
            },
        },
        {
            sequelize,
            tableName: 'pf_plans',
            indexes: [
                {
                    name: 'pf_plans_1',
                    using: 'BTREE',
                    fields: [{ name: 'status_id' }, { name: 'is_custom' }],
                },
                {
                    name: 'pf_plans_2',
                    using: 'BTREE',
                    fields: [{ name: 'name' }],
                },
            ],
            scopes: {
                withStatus: () => ({
                    include: [
                        {
                            model: sequelize.models.Statuses,
                            as: 'status',
                            attributes: ['id', 'value'],
                            where: {},
                        },
                    ],
                }),
                withCategories: (options) => ({
                    include: [
                        {
                            model: sequelize.models.SurveyQuestionGroups,
                            as: 'categories',
                            attributes: options?.attributes ?? ['id', ['description', 'value']],
                            through: {
                                as: 'content_categories',
                                attributes: [],
                            },
                            required: options?.required ?? false,
                            where: options?.where ?? {},
                        },
                    ],
                }),
                withUserPfPlanProgress: (options) => ({
                    include: [
                        {
                            model: sequelize.models.UserPfPlanProgress,
                            as: 'user_pf_plan_progress',
                            attributes: ['fulfilled', 'unfulfilled', 'skipped'],
                            required: false,
                            where: {
                                user_id: options?.userId,
                            },
                            limit: 1,
                            order: [['updated_at', 'DESC']],
                        },
                    ],
                }),
                withUserPfPlan: (options) => ({
                    include: [
                        {
                            model: sequelize.models.UserPfPlans,
                            as: 'user_pf_plan',
                            attributes: [],
                            required: false,
                            where: {
                                user_id: options?.userId,
                            },
                        },
                    ],
                }),
                withUserFavoritePfPlan: (options) => ({
                    include: [
                        {
                            model: sequelize.models.UserFavoritePfPlans,
                            as: 'user_favorite_pf_plans',
                            attributes: [],
                            required: true,
                            where: {
                                user_id: options?.userId,
                                is_favorite: options?.isFavorite ?? true,
                            },
                        },
                    ],
                }),
                defaultOrder: (custom) => {
                    if (custom) {
                        return {
                            order: custom,
                        };
                    }

                    return {
                        order: [
                            ['id', 'DESC'],
                            [
                                {
                                    model: sequelize.models.SurveyQuestionGroups,
                                    as: 'categories',
                                },
                                {
                                    model: sequelize.models.ContentCategories,
                                    as: 'content_categories',
                                },
                                'id',
                                'ASC',
                            ],
                        ],
                    };
                },
            },
            hooks: {
                beforeCreate: handleUpload,
                beforeUpdate: handleUpload,
                afterUpdate: handleUpdateUpload,
                afterDestroy: handleDestroyUpload,
            },
        },
    );
    model.associate = () => {
        const { PfPlanDailies, Statuses, PfPlans, UserFavoritePfPlans, UserPfPlanProgress, UserPfPlans, ContentCategories, SurveyQuestionGroups } =
            sequelize.models;

        PfPlans.hasMany(PfPlanDailies, { as: 'pf_plan_dailies', foreignKey: 'pf_plan_id' });

        PfPlans.belongsTo(Statuses, { as: 'status', foreignKey: 'status_id' });

        PfPlans.belongsTo(sequelize.models.Users, { as: 'provider', foreignKey: 'provider_id' });

        PfPlans.hasMany(UserFavoritePfPlans, { as: 'user_favorite_pf_plans', foreignKey: 'pf_plan_id' });

        PfPlans.hasMany(UserPfPlanProgress, { as: 'user_pf_plan_progress', foreignKey: 'pf_plan_id' });

        PfPlans.hasMany(UserPfPlans, { as: 'user_pf_plan', foreignKey: 'pf_plan_id' });

        PfPlans.hasOne(UserPfPlans, { as: 'user_recommended_pf_plan', foreignKey: 'pf_plan_id' });

        PfPlans.hasMany(ContentCategories, { as: 'content_categories', foreignKey: 'content_id' });

        PfPlans.belongsToMany(SurveyQuestionGroups, {
            as: 'categories',
            through: {
                model: ContentCategories,
                as: 'content_categories',
                scope: { content_type: CONTENT_CATEGORIES_TYPE.PF_PLAN },
            },
            foreignKey: 'content_id',
            otherKey: 'category_id',
        });
    };
    return model;
};
