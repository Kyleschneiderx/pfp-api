const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_promo_codes',
    schema: {},
    columns: {
        stripe_payment_intent_id: {
            type: DataTypes.STRING,
            after: 'payment_id',
        },
    },
    indexes: [],
});

