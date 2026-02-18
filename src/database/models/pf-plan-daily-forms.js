// Junction table between PF plan dailies and custom forms
// Defines: id, pf_plan_daily_id, custom_form_id, created_at, updated_at, deleted_at

export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'PfPlanDailyForms',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            pf_plan_daily_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'pf_plan_dailies',
                    key: 'id',
                },
                allowNull: false,
            },
            custom_form_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'custom_forms',
                    key: 'id',
                },
                allowNull: false,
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
        {
            sequelize,
            tableName: 'pf_plan_daily_forms',
            indexes: [],
        },
    );

    // No associations needed; handled via PfPlanDailies
    model.associate = () => {
        const { PfPlanDailyForms, CustomForms, UserFormAnswers } = sequelize.models;
        PfPlanDailyForms.belongsTo(CustomForms, { as: 'custom_form', foreignKey: 'custom_form_id' });
    };

    return model;
};
