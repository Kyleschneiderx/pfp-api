const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'calendar_connections',
    schema: {
        id: {
            autoIncrement: true,
            type: DataTypes.INTEGER,
            primaryKey: true,
        },
        user_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id',
            },
        },
        provider: {
            type: DataTypes.STRING(50),
            allowNull: false,
        },
        email: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        access_token: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        refresh_token: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        expires_at: {
            type: DataTypes.DATE,
            allowNull: true,
        },
        connected: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
        },
        connected_at: {
            type: DataTypes.DATE,
            allowNull: true,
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
        encrypt_meta: {
            type: DataTypes.JSON,
            allowNull: true,
        },
    },
    columns: {},
    indexes: [
        {
            name: 'calendar_connections_user_id_provider_unique',
            using: 'BTREE',
            fields: [{ name: 'user_id' }, { name: 'provider' }],
            unique: true,
        },
        {
            name: 'calendar_connections_user_id',
            using: 'BTREE',
            fields: [{ name: 'user_id' }],
        },
    ],
});
