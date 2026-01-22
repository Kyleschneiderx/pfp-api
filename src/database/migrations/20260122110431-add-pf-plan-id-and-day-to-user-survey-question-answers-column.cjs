const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'user_survey_question_answers',
    schema: {},
    columns: {
        pf_plan_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'see pf_plans table',
            references: {
                model: 'pf_plans',
                key: 'id',
            },
        },
        day: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
    },
    indexes: [
        {
            name: 'user_survey_question_answers_user_id_pf_plan_id_day',
            using: 'BTREE',
            fields: [{ name: 'user_id' }, { name: 'pf_plan_id' }, { name: 'day' }],
        },
    ],
});
