const createMigration = require('../../utils/sequelize-migration.cjs');
const { DataTypes } = require('sequelize');

module.exports = createMigration({
    table: 'pf_plan_daily_forms',
    schema: {
        id: {
            autoIncrement: true,
            type: DataTypes.INTEGER,
            primaryKey: true,
        },
        pf_plan_daily_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: { model: 'pf_plan_dailies', key: 'id' },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        custom_form_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: { model: 'custom_forms', key: 'id' },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
        },
        created_at: { type: DataTypes.DATE },
        updated_at: { type: DataTypes.DATE },
        deleted_at: { type: DataTypes.DATE },
    },
    indexes: [{ fields: ['pf_plan_daily_id'] }, { fields: ['custom_form_id'] }],
});
