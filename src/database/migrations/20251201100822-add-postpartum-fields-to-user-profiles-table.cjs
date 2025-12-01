const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_profiles',
    schema: {},
    columns: {
        given_birth_last_six_months: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'trimester',
        },
        months_postpartum: {
            type: DataTypes.INTEGER,
            after: 'given_birth_last_six_months',
        },
    },
    indexes: [],
});
