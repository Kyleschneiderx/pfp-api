const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'users',
    schema: {},
    columns: {
        metadata: {
            type: DataTypes.JSON,
            after: 'klaviyo_id',
            defaultValue: {},
            allowNull: false,
        },
    },
    indexes: [],
});
