const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'users',
    schema: {},
    columns: {
        stripe_id: {
            type: DataTypes.STRING,
            after: 'apple_id',
            unique: true,
        },
    },
    indexes: [],
});
