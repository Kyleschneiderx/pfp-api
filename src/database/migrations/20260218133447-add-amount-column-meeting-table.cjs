const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {},
    columns: {
        amount_refunded: {
            type: DataTypes.DECIMAL(10, 2),
            defaultValue: 0,
            after: 'stripe_price_id',
        },
        amount_paid: {
            type: DataTypes.DECIMAL(10, 2),
            defaultValue: 0,
            after: 'stripe_price_id',
        },
        amount: {
            type: DataTypes.DECIMAL(10, 2),
            defaultValue: 0,
            after: 'stripe_price_id',
        },
    },
    indexes: [],
});
