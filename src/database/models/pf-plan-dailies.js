export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'PfPlanDailies',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            pf_plan_id: {
                type: DataTypes.INTEGER,
                comment: 'see pf_plans table',
                references: {
                    model: 'pf_plans',
                    key: 'id',
                },
            },
            name: {
                type: DataTypes.STRING(200),
            },
            day: {
                type: DataTypes.INTEGER,
            },
            requires_pfdi_update: {
                type: DataTypes.BOOLEAN,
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
            tableName: 'pf_plan_dailies',
            indexes: [
                {
                    name: 'pf_plan_dailies_pf_plan_id',
                    using: 'BTREE',
                    fields: [{ name: 'pf_plan_id' }],
                },
                {
                    name: 'pf_plan_dailies_name',
                    using: 'BTREE',
                    fields: [{ name: 'name' }],
                },
            ],
        },
    );
    model.associate = () => {
        const {
            PfPlanDailies,
            PfPlanDailyContents,
            UserPfPlanDailyProgress,
            UserPfPlanProgress,
            UserSurveyQuestionAnswers,
            PfPlanDailyForms,
            CustomForms,
            UserFormAnswers,
        } = sequelize.models;

        PfPlanDailies.hasOne(UserPfPlanDailyProgress, { as: 'user_pf_plan_daily_progress', foreignKey: 'pf_plan_daily_id' });

        PfPlanDailies.hasOne(UserPfPlanProgress, { as: 'user_pf_plan_progress', foreignKey: 'day', sourceKey: 'day' });

        PfPlanDailies.hasMany(PfPlanDailyContents, { as: 'pf_plan_daily_contents', foreignKey: 'pf_plan_daily_id' });

        PfPlanDailies.hasOne(UserSurveyQuestionAnswers, {
            as: 'user_survey_question_answers',
            foreignKey: 'day',
            sourceKey: 'day',
        });

        PfPlanDailies.hasMany(PfPlanDailyForms, {
            as: 'pf_plan_daily_forms',
            foreignKey: 'pf_plan_daily_id',
            onDelete: 'CASCADE',
            hooks: true,
        });
        PfPlanDailies.belongsToMany(CustomForms, {
            through: PfPlanDailyForms,
            as: 'custom_forms',
            foreignKey: 'pf_plan_daily_id',
            otherKey: 'custom_form_id',
            onDelete: 'CASCADE',
            hooks: true,
        });
        PfPlanDailies.hasMany(UserFormAnswers, {
            as: 'user_form_answers',
            foreignKey: 'pf_plan_daily_id',
            onDelete: 'CASCADE',
            hooks: true,
        });
    };
    return model;
};
