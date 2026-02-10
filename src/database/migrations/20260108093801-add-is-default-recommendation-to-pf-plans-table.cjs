const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'pf_plans',
    schema: {},
    columns: {
        is_default_recommendation: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'is_custom',
        },
    },
    indexes: [],
});
