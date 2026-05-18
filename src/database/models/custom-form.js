export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'CustomForms',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            identifier: {
                type: DataTypes.STRING(36),
                allowNull: false,
                unique: true,
            },
            version: {
                type: DataTypes.INTEGER,
                allowNull: false,
                defaultValue: 1,
            },
            name: {
                type: DataTypes.STRING(255),
                allowNull: true,
            },
            schema: {
                type: DataTypes.JSON,
                allowNull: false,
            },
            provider_id: {
                type: DataTypes.INTEGER,
                comment: 'see users table — provider who owns this content; null for public content',
                references: {
                    model: 'users',
                    key: 'id',
                },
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
            tableName: 'custom_forms',
            paranoid: true,
            deletedAt: 'deleted_at',
            indexes: [],
        },
    );

    model.associate = () => {
        const { CustomForms, PfPlanDailyForms, UserFormAnswers } = sequelize.models;
        CustomForms.belongsTo(sequelize.models.Users, { as: 'provider', foreignKey: 'provider_id' });
        CustomForms.hasMany(PfPlanDailyForms, { as: 'pf_plan_daily_forms', foreignKey: 'custom_form_id' });

        CustomForms.hasMany(UserFormAnswers, { as: 'user_form_answers', foreignKey: 'custom_form_id' });
    };

    return model;
};
