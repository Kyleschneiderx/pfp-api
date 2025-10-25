const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {},
    columns: {
        stripe_coupon_id: {
            type: DataTypes.STRING,
            after: 'stripe_price_id',
        },
        benefit_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'user_invite_credits',
                key: 'id',
            },
            after: 'stripe_price_id',
        },
    },
    indexes: [],
});
