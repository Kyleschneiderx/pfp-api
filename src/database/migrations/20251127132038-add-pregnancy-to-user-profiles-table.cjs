const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_profiles',
    schema: {},
    columns: {
        is_pregnant: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'description',
        },
        trimester: {
            type: DataTypes.INTEGER,
            after: 'description',
        },
        gender: {
            type: DataTypes.STRING,
            after: 'description',
        },
    },
    indexes: [],
});
