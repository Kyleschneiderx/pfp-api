const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'permissions',
    schema: {},
    columns: {
        group_name: {
            type: DataTypes.STRING,
            after: 'key',
        },
    },
    indexes: [],
});
