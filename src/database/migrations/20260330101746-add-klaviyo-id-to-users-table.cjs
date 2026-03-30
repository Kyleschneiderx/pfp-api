const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'users',
    schema: {},
    columns: {
        klaviyo_id: {
            type: DataTypes.STRING,
            after: 'default_card_id',
            unique: true,
        },
    },
    indexes: [],
});
