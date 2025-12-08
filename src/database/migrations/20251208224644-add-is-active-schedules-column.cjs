const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'schedules',
    schema: {},
    columns: {
        is_active: {
            type: DataTypes.BOOLEAN,
            defaultValue: true,
            after: 'availabilities',
        },
    },
    indexes: [],
});

