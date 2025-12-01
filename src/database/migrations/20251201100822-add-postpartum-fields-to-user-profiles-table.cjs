const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_profiles',
    schema: {},
    columns: {
        months_postpartum: {
            type: DataTypes.INTEGER,
            after: 'trimester',
        },
        given_birth_last_six_months: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'trimester',
        },
    },
    indexes: [],
});
