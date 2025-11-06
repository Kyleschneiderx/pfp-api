import { Visibility } from '@flystorage/file-storage';
import file from '../../utils/file.js';
import storage from '../../common/aws-storage/index.js';
import { PRACTICE_PHOTO_PATH, PRACTICE_PHOTO_HEIGHT, PRACTICE_PHOTO_WIDTH } from '../../constants/index.js';

export default (sequelize, DataTypes) => {
    const handleUpload = async (instance) => {
        const photo = await file.prepareUpload(instance.photo, { resize: { width: PRACTICE_PHOTO_WIDTH, height: PRACTICE_PHOTO_HEIGHT } });

        const uploads = [];

        instance._originalDataValues = { ...instance._previousDataValues };

        if (photo) {
            instance.photo = `${PRACTICE_PHOTO_PATH}/${photo.upload.filename}`;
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
        'Practices',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            name: {
                type: DataTypes.STRING,
            },
            slug: {
                type: DataTypes.STRING,
                unique: true,
            },
            bio: {
                type: DataTypes.TEXT,
            },
            npi: {
                type: DataTypes.STRING,
            },
            photo: {
                type: DataTypes.STRING,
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
            tableName: 'practices',
            indexes: [],
            scopes: {},
            hooks: {
                beforeCreate: handleUpload,
                beforeUpdate: handleUpload,
                afterUpdate: handleUpdateUpload,
                afterDestroy: handleDestroyUpload,
            },
        },
    );
    model.associate = () => {
        const { Practices, Users } = sequelize.models;

        // Practices.hasMany(Users, { as: 'users', foreignKey: 'practice_id' });
    };

    return model;
};
