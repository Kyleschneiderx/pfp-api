const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'users',
    schema: {},
    columns: {
        stripe_account_id: {
            type: DataTypes.STRING(100),
            after: 'default_card_id',
        },
        stripe_charges_enabled: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'stripe_account_id',
        },
        stripe_payouts_enabled: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'stripe_charges_enabled',
        },
        stripe_requirements: {
            type: DataTypes.JSON,
            after: 'stripe_payouts_enabled',
        },
        stripe_onboarded_at: {
            type: DataTypes.DATE,
            after: 'stripe_requirements',
        },
    },
    indexes: [],
});
