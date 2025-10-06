const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'users',
    schema: {},
    columns: {
        default_card_id: {
            type: DataTypes.STRING,
            after: 'stripe_id',
        },
    },
    indexes: [],
});
