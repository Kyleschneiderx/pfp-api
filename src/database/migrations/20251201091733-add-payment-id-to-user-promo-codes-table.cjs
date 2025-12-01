const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_promo_codes',
    schema: {},
    columns: {
        payment_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'user_subscriptions',
                key: 'id',
            },
            after: 'inviter_id',
        },
    },
    indexes: [],
});
