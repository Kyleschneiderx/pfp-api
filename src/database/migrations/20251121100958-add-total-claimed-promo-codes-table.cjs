const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'promo_codes',
    schema: {},
    columns: {
        total_claimed: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            after: 'times_to_claim',
        },
    },
    indexes: [],
});
