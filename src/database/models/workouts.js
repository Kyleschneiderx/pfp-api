import { Visibility } from '@flystorage/file-storage';
import file from '../../utils/file.js';
import storage from '../../common/aws-storage/index.js';
import { CONTENT_PHOTO_HEIGHT, CONTENT_PHOTO_WIDTH, WORKOUT_PHOTO_PATH } from '../../constants/index.js';

export default (sequelize, DataTypes) => {
    const handleUpload = async (instance) => {
        const [photo] = await Promise.all([
            file.prepareUpload(instance.photo, { resize: { width: CONTENT_PHOTO_WIDTH, height: CONTENT_PHOTO_HEIGHT } }),
        ]);

        const uploads = [];

        instance._originalDataValues = { ...instance._previousDataValues };

        if (photo) {
            instance.photo = `${WORKOUT_PHOTO_PATH}/${photo.upload.filename}`;
            uploads.push(storage.write(instance.photo, photo.upload.data, { mimeType: photo.upload.mimetype, visibility: Visibility.PRIVATE }));
        }

        if (uploads.length) {
            await Promise.all(uploads);
        }
    };
    const handleUpdateUpload = async (instance) => {
        const toRemove = [];

        const originalValues = instance._originalDataValues;

        if (instance.changed('photo') && originalValues.photo) {
            toRemove.push(storage.deleteFile(originalValues.photo));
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

        if (toRemove.length) {
            await Promise.all(toRemove);
        }
    };
    const model = sequelize.define(
        'Workouts',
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
            photo: {
                type: DataTypes.STRING(300),
            },
            is_premium: {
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
            tableName: 'workouts',
            indexes: [
                {
                    name: 'workouts_status_id',
                    using: 'BTREE',
                    fields: [{ name: 'status_id' }],
                },
                {
                    name: 'workouts_name',
                    using: 'BTREE',
                    fields: [{ name: 'name' }],
                },
                {
                    name: 'workouts_status_id_name',
                    using: 'BTREE',
                    fields: [{ name: 'status_id' }, { name: 'name' }],
                },
                {
                    name: 'workouts_is_premium',
                    using: 'BTREE',
                    fields: [{ name: 'is_premium' }],
                },
                {
                    name: 'workouts_status_id_is_premium',
                    using: 'BTREE',
                    fields: [{ name: 'status_id' }, { name: 'is_premium' }],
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
                withUserFavoriteWorkout: (options) => ({
                    include: [
                        {
                            model: sequelize.models.UserFavoriteWorkouts,
                            as: 'user_favorite_workouts',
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
        const { WorkoutExercises, Statuses, Workouts, UserFavoriteWorkouts, UserPfPlanWorkoutProgress } = sequelize.models;

        Workouts.hasMany(WorkoutExercises, { as: 'workout_exercises', foreignKey: 'workout_id' });

        Workouts.hasOne(WorkoutExercises, { as: 'workout_exercise', foreignKey: 'workout_id' });

        Workouts.belongsTo(Statuses, { as: 'status', foreignKey: 'status_id' });

        Workouts.hasMany(UserFavoriteWorkouts, { as: 'user_favorite_workouts', foreignKey: 'workout_id' });

        Workouts.hasMany(UserPfPlanWorkoutProgress, { as: 'user_pf_plan_workout_progress', foreignKey: 'workout_id' });
    };
    return model;
};
