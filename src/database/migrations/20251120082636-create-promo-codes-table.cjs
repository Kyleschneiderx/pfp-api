const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'promo_codes',
    schema: {
        id: {
            autoIncrement: true,
            type: DataTypes.INTEGER,
            primaryKey: true,
        },
        code: {
            type: DataTypes.STRING,
            unique: true,
        },
        times_to_claim: {
            type: DataTypes.INTEGER,
        },
        voucher_to_generate: {
            type: DataTypes.INTEGER,
        },
        percent_off: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
        },
        expires_at: {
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
