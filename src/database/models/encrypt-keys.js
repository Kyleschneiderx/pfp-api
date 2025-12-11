import KeyManager from '../../utils/key-manager.js';

export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'EncryptKeys',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            key_id: {
                type: DataTypes.STRING(50),
                allowNull: false,
                unique: true,
            },
            encrypted_key: {
                type: DataTypes.TEXT,
                allowNull: false,
            },
            is_active: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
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
            tableName: 'encrypt_keys',
            indexes: [],
        },
    );
    model.attachKeyManager = async function () {
        if (this.keyManager) return null;

        const keyManager = new KeyManager({
            model: model,
            masterKey: process.env.ENCRYPT_MASTER_KEY,
        });
        await keyManager.init();

        this.keyManager = keyManager;

        return keyManager;
    };
    return model;
};
