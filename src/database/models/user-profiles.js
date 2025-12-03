import { Visibility } from '@flystorage/file-storage';
import file from '../../utils/file.js';
import storage from '../../common/aws-storage/index.js';
import { USER_PHOTO_HEIGHT, USER_PHOTO_WIDTH, USER_PHOTO_PATH } from '../../constants/index.js';

export default (sequelize, DataTypes) => {
    const handleUpload = async (instance) => {
        const [photo] = await Promise.all([file.prepareUpload(instance.photo, { resize: { width: USER_PHOTO_WIDTH, height: USER_PHOTO_HEIGHT } })]);

        const uploads = [];

        instance._originalDataValues = { ...instance._previousDataValues };

        if (photo) {
            instance.photo = `${USER_PHOTO_PATH}/${photo.upload.filename}`;
            uploads.push(storage.write(instance.photo, photo.upload.data, { mimeType: photo.upload.mimetype, visibility: Visibility.PRIVATE }));
        }

        if (uploads.length) {
            console.log('uploading');
            await Promise.all(uploads);
        }
    };
    const handleUpdateUpload = async (instance) => {
        const toRemove = [];

        const originalValues = instance._originalDataValues;

        if (instance.changed('photo') && instance.photo && originalValues.photo) {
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
        'UserProfiles',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            user_id: {
                type: DataTypes.INTEGER,
                comment: 'see users table',
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            name: {
                type: DataTypes.STRING(300),
            },
            contact_number: {
                type: DataTypes.STRING(50),
            },
            birthdate: {
                type: DataTypes.DATEONLY,
            },
            description: {
                type: DataTypes.TEXT,
            },
            npi: {
                type: DataTypes.STRING,
            },
            license: {
                type: DataTypes.JSON,
            },
            photo: {
                type: DataTypes.STRING(300),
            },
            is_pregnant: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            trimester: {
                type: DataTypes.INTEGER,
            },
            given_birth_last_six_months: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            months_postpartum: {
                type: DataTypes.INTEGER,
            },
            gender: {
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
            tableName: 'user_profiles',
            indexes: [
                {
                    name: 'user_profiles_user_id',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }],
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
    return model;
};
