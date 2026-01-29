export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'UserSurveyQuestionAnswers',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            user_id: {
                type: DataTypes.INTEGER,
                comment: 'see users table',
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            answers: {
                type: DataTypes.TEXT,
            },
            encrypt_meta: {
                type: DataTypes.JSON,
            },
            scores: {
                type: DataTypes.JSON,
            },
            pf_plan_id: {
                type: DataTypes.INTEGER,
                comment: 'see pf_plans table',
                references: {
                    model: 'pf_plans',
                    key: 'id',
                },
            },
            user_pf_plan_id: {
                type: DataTypes.INTEGER,
                comment: 'see user_pf_plans table',
                references: {
                    model: 'user_pf_plans',
                    key: 'id',
                },
            },
            day: {
                type: DataTypes.INTEGER,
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
            tableName: 'user_survey_question_answers',
            indexes: [
                {
                    name: 'user_survey_question_answers_user_id',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }],
                },
                {
                    name: 'user_survey_question_answers_user_id_pf_plan_id_day',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }, { name: 'pf_plan_id' }, { name: 'day' }],
                },
            ],
            scopes: {},
        },
    );
    model.associate = () => {
        const { UserSurveyQuestionAnswers, PfPlans, UserPfPlans } = sequelize.models;

        UserSurveyQuestionAnswers.belongsTo(PfPlans, { as: 'pf_plan', foreignKey: 'pf_plan_id' });
        UserSurveyQuestionAnswers.belongsTo(UserPfPlans, { as: 'user_pf_plan', foreignKey: 'user_pf_plan_id' });
    };
    return model;
};
