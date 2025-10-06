const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {},
    columns: {
        transcription: {
            type: DataTypes.TEXT('long'),
            after: 'stripe_price_id',
        },
    },
    indexes: [],
});
