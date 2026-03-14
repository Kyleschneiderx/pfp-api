const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'revenuecat_webhooks',
    schema: {},
    columns: {
        error: {
            type: DataTypes.JSON,
            after: 'data',
        },
    },
    indexes: [],
});
