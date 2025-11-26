const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'users',
    schema: {},
    columns: {
        twofa_secret: {
            type: DataTypes.STRING,
            after: 'password',
        },
        encrypt_meta: {
            type: DataTypes.JSON,
            after: 'status_id',
        },
    },
    indexes: [],
});
