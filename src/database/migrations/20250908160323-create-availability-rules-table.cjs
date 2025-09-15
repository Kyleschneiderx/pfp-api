const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'availability_rules',
    schema: {
        id: {
            autoIncrement: true,
            type: DataTypes.INTEGER,
            primaryKey: true,
        },
        availability_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'availabilities',
                key: 'id',
            },
        },
        day: {
            type: DataTypes.INTEGER,
        },
        starts_at: {
            type: DataTypes.TIME,
        },
        ends_at: {
            type: DataTypes.TIME,
        },
        created_at: {
            type: DataTypes.DATE,
        },
        updated_at: {
            type: DataTypes.DATE,
        },
        deleted_at: {
            type: DataTypes.DATE,
        },
    },
    columns: {},
    indexes: [],
});
