const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'cpt_codes',
    schema: {
        id: {
            autoIncrement: true,
            type: DataTypes.INTEGER,
            primaryKey: true,
        },
        code: {
            type: DataTypes.STRING(50),
            unique: true,
        },
        name: {
            type: DataTypes.STRING,
        },
        description: {
            type: DataTypes.STRING,
        },
        is_timed: {
            type: DataTypes.BOOLEAN,
        },
    },
    columns: {},
    indexes: [],
});
