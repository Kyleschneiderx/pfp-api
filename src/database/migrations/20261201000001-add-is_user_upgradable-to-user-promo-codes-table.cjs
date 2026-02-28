const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_promo_codes',
    schema: {},
    columns: {
        is_user_upgradable: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            after: 'id',
        },
    },
    indexes: [],
});
