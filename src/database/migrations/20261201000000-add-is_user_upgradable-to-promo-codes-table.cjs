const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'promo_codes',
    schema: {},
    columns: {
        is_user_upgradable: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            // Place after the id column for consistency
            after: 'id',
        },
    },
    indexes: [],
});
