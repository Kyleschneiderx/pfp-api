const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {},
    columns: {
        provider_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'users',
                key: 'id',
            },
            after: 'user_id',
        },
        platform_fee_amount: {
            type: DataTypes.DECIMAL(10, 2),
            defaultValue: 0,
            after: 'amount_refunded',
        },
    },
    indexes: [],
});
