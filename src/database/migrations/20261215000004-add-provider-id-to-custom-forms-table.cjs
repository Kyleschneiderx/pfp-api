const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'custom_forms',
    schema: {},
    columns: {
        provider_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'see users table — provider who owns this content; null for public content',
            references: {
                model: 'users',
                key: 'id',
            },
            after: 'schema',
        },
    },
    indexes: [
        {
            name: 'custom_forms_provider_id',
            using: 'BTREE',
            fields: [{ name: 'provider_id' }],
        },
    ],
});
