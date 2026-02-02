const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_profiles',
    schema: {},
    columns: {
        npi: {
            type: DataTypes.STRING,
            after: 'description',
        },
        license: {
            type: DataTypes.JSON,
            after: 'description',
        },
    },
    indexes: [],
});
