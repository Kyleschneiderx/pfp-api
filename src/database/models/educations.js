import { Visibility } from '@flystorage/file-storage';
import file from '../../utils/file.js';
import storage from '../../common/aws-storage/index.js';
import {
    CONTENT_PHOTO_HEIGHT,
    CONTENT_PHOTO_WIDTH,
    CONTENT_CATEGORIES_TYPE,
    EDUCATION_PHOTO_PATH,
    EDUCATION_MEDIA_PATH,
} from '../../constants/index.js';

export default (sequelize, DataTypes) => {
    const handleUpload = async (instance) => {
        const [photo, media] = await Promise.all([
            file.prepareUpload(instance.photo, { resize: { width: CONTENT_PHOTO_WIDTH, height: CONTENT_PHOTO_HEIGHT } }),
            file.prepareUpload(instance.media_upload),
        ]);

        const uploads = [];

        instance._originalDataValues = { ...instance._previousDataValues };

        if (photo) {
            instance.photo = `${EDUCATION_PHOTO_PATH}/${photo.upload.filename}`;
            uploads.push(storage.write(instance.photo, photo.upload.data, { mimeType: photo.upload.mimetype, visibility: Visibility.PRIVATE }));
        }

        if (media) {
            instance.media_upload = `${EDUCATION_MEDIA_PATH}/${media.upload.filename}`;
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
        'Educations',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            title: {
                type: DataTypes.STRING(300),
            },
            description: {
                type: DataTypes.STRING(100),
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
            reference_pf_plan_id: {
                type: DataTypes.INTEGER,
                comment: 'see pf_plans table',
                references: {
                    model: 'pf_plans',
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
            tableName: 'educations',
            indexes: [
                {
                    name: 'educations_title',
                    using: 'BTREE',
                    fields: [{ name: 'title' }],
                },
                {
                    name: 'educations_status_id',
                    using: 'BTREE',
                    fields: [{ name: 'status_id' }],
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
                withCategories: () => ({
                    include: [
                        {
                            model: sequelize.models.SurveyQuestionGroups,
                            as: 'categories',
                            attributes: ['id', ['description', 'value']],
                            through: {
                                as: 'content_categories',
                                attributes: [],
                            },
                            required: false,
                            where: {},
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
                            ['categories', 'content_categories', 'id', 'ASC'],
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
        const { Educations, Statuses, UserFavoriteEducations, ContentCategories, SurveyQuestionGroups, PfPlans } = sequelize.models;

        Educations.belongsTo(Statuses, { as: 'status', foreignKey: 'status_id' });

        Educations.belongsTo(sequelize.models.Users, { as: 'provider', foreignKey: 'provider_id' });

        Educations.hasMany(UserFavoriteEducations, { as: 'user_favorite_educations', foreignKey: 'education_id' });

        Educations.hasMany(ContentCategories, { as: 'content_categories', foreignKey: 'content_id' });

        Educations.belongsTo(PfPlans, { as: 'reference_pf_plan', foreignKey: 'reference_pf_plan_id' });

        Educations.belongsToMany(SurveyQuestionGroups, {
            as: 'categories',
            through: {
                model: ContentCategories,
                as: 'content_categories',
                scope: { content_type: CONTENT_CATEGORIES_TYPE.EDUCATION },
            },
            foreignKey: 'content_id',
            otherKey: 'category_id',
        });
    };
    return model;
};
