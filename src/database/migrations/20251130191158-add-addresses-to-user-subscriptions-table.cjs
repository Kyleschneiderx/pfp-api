const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_subscriptions',
    schema: {},
    columns: {
        shipping_address: {
            type: DataTypes.JSON,
            after: 'response',
        },
        billing_address: {
            type: DataTypes.JSON,
            after: 'shipping_address',
        },
    },
    indexes: [],
});
