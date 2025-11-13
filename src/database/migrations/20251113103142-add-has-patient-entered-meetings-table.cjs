const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {},
    columns: {
        has_patient_entered: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'benefit_id',
        },
    },
    indexes: [],
});
