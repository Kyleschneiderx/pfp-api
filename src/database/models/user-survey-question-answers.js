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
                type: DataTypes.JSON,
            },
            scores: {
                type: DataTypes.JSON,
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
            ],
            scopes: {},
        },
    );
    model.associate = () => {
        // Associations removed - question_id is now stored in JSON answers array
    };
    return model;
};
