const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_promo_codes',
    schema: {
        id: {
            autoIncrement: true,
            type: DataTypes.INTEGER,
            primaryKey: true,
        },
        user_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'users',
                key: 'id',
            },
        },
        promo_code_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'promo_codes',
                key: 'id',
            },
        },
        percent_off: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
        },
        claim_batch: {
            type: DataTypes.INTEGER,
            defaultValue: 1,
        },
        inviter_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'users',
                key: 'id',
            },
        },
        expires_at: {
            type: DataTypes.DATE,
        },
        claimed_at: {
            type: DataTypes.DATE,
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
    columns: {},
    indexes: [],
});
