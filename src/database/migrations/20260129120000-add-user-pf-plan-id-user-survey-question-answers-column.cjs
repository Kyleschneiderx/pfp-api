const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_survey_question_answers',
    schema: {},
    columns: {
        user_pf_plan_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'see user_pf_plans table',
            references: {
                model: 'user_pf_plans',
                key: 'id',
            },
        },
    },
    indexes: [],
});
