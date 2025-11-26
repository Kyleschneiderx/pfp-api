const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'system_audits',
    schema: {},
    columns: {
        metadata: {
            type: DataTypes.JSON,
            after: 'description_id',
        },
    },
    indexes: [],
});
