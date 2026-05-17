import { Visibility } from '@flystorage/file-storage';
import file from '../../utils/file.js';
import storage from '../../common/aws-storage/index.js';
import { EXERCISE_PHOTO_PATH, EXERCISE_VIDEO_PATH, CONTENT_PHOTO_HEIGHT, CONTENT_PHOTO_WIDTH } from '../../constants/index.js';

export default (sequelize, DataTypes) => {
    const handleUpload = async (instance) => {
        const [photo, video] = await Promise.all([
            file.prepareUpload(instance.photo, { resize: { width: CONTENT_PHOTO_WIDTH, height: CONTENT_PHOTO_HEIGHT } }),
            file.prepareUpload(instance.video),
        ]);

        const uploads = [];

        instance._originalDataValues = { ...instance._previousDataValues };

        if (photo) {
            instance.photo = `${EXERCISE_PHOTO_PATH}/${photo.upload.filename}`;
            uploads.push(storage.write(instance.photo, photo.upload.data, { mimeType: photo.upload.mimetype, visibility: Visibility.PRIVATE }));
        }

        if (video) {
            instance.video = `${EXERCISE_VIDEO_PATH}/${video.upload.filename}`;
            uploads.push(storage.write(instance.video, video.upload.data, { mimeType: video.upload.mimetype, visibility: Visibility.PRIVATE }));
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

        if (instance.changed('video') && instance.video && originalValues.video) {
            toRemove.push(storage.deleteFile(originalValues.video));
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

        if (instance.video) {
            toRemove.push(storage.deleteFile(instance.video));
        }

        if (toRemove.length) {
            await Promise.all(toRemove);
        }
    };
    const model = sequelize.define(
        'Exercises',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            name: {
                type: DataTypes.STRING(200),
            },
            category_id: {
                type: DataTypes.INTEGER,
                comment: 'see exercise_categories table',
                references: {
                    model: 'exercise_categories',
                    key: 'id',
                },
            },
            sets: {
                type: DataTypes.INTEGER,
            },
            reps: {
                type: DataTypes.INTEGER,
            },
            hold: {
                comment: 'in seconds',
                type: DataTypes.INTEGER,
            },
            rest: {
                comment: 'in seconds',
                type: DataTypes.INTEGER,
            },
            description: {
                type: DataTypes.TEXT,
            },
            how_to: {
                type: DataTypes.TEXT,
            },
            photo: {
                type: DataTypes.STRING(250),
            },
            video: {
                type: DataTypes.STRING(250),
            },
            provider_id: {
                type: DataTypes.INTEGER,
                comment: 'see users table — provider who owns this content; null for public content',
                references: {
                    model: 'users',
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
            tableName: 'exercises',
            indexes: [
                {
                    name: 'exercises_name',
                    using: 'BTREE',
                    fields: [{ name: 'name' }],
                },
                {
                    name: 'exercises_category_id',
                    using: 'BTREE',
                    fields: [{ name: 'category_id' }],
                },
            ],
            hooks: {
                beforeCreate: handleUpload,
                beforeUpdate: handleUpload,
                afterUpdate: handleUpdateUpload,
                afterDestroy: handleDestroyUpload,
            },
        },
    );
    model.associate = () => {
        const { Exercises, ExerciseCategories, Users } = sequelize.models;

        Exercises.belongsTo(ExerciseCategories, { as: 'exercise_category', foreignKey: 'category_id' });
        Exercises.belongsTo(Users, { as: 'provider', foreignKey: 'provider_id' });
    };
    return model;
};
