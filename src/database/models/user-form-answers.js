export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'UserFormAnswers',
        {
            id: { autoIncrement: true, type: DataTypes.INTEGER, primaryKey: true },
            user_id: { type: DataTypes.INTEGER, allowNull: false },
            user_pf_plan_id: { type: DataTypes.INTEGER, allowNull: false },
            pf_plan_daily_id: { type: DataTypes.INTEGER, allowNull: false },
            custom_form_id: { type: DataTypes.INTEGER, allowNull: false },
            questions: { type: DataTypes.JSON, allowNull: false },
            answers: { type: DataTypes.TEXT, allowNull: false },
            encrypt_meta: { type: DataTypes.JSON, allowNull: false },
            created_at: { type: DataTypes.DATE },
            updated_at: { type: DataTypes.DATE },
            deleted_at: { type: DataTypes.DATE },
        },
        {
            sequelize,
            tableName: 'user_form_answers',
            paranoid: true,
            deletedAt: 'deleted_at',
            indexes: [{ fields: ['user_id'] }, { fields: ['user_pf_plan_id'] }, { fields: ['pf_plan_daily_id'] }, { fields: ['custom_form_id'] }],
        },
    );

    model.associate = () => {
        const { UserFormAnswers, CustomForms, PfPlanDailies, UserPfPlans } = sequelize.models;

        UserFormAnswers.belongsTo(CustomForms, { as: 'custom_form', foreignKey: 'custom_form_id' });
        UserFormAnswers.belongsTo(PfPlanDailies, { as: 'pf_plan_daily', foreignKey: 'pf_plan_daily_id' });
        UserFormAnswers.belongsTo(UserPfPlans, { as: 'user_pf_plan', foreignKey: 'user_pf_plan_id' });
    };

    return model;
};
