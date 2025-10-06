const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {},
    columns: {
        transaction_id: {
            type: DataTypes.STRING,
            after: 'stripe_price_id',
        },
    },
    indexes: [],
});
