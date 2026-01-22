const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface, Sequelize) {
        // Rename existing tables to _bak
        await queryInterface.renameTable('user_survey_question_answers', 'user_survey_question_answers_bak');
        await queryInterface.renameTable('user_survey_question_answer_scores', 'user_survey_question_answer_scores_bak');

        // Create new user_survey_question_answers table with JSON columns
        await queryInterface.createTable('user_survey_question_answers', {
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
        });

        // Create indexes
        await queryInterface.addIndex('user_survey_question_answers', ['user_id'], {
            name: 'user_survey_question_answers_user_id',
            using: 'BTREE',
        });

        // Migrate data from _bak tables to new JSON structure
        const [legacyAnswers, legacyScores] = await Promise.all([
            queryInterface.sequelize.query('SELECT * FROM user_survey_question_answers_bak', {
                type: Sequelize.QueryTypes.SELECT,
            }),
            queryInterface.sequelize.query('SELECT * FROM user_survey_question_answer_scores_bak', {
                type: Sequelize.QueryTypes.SELECT,
            }),
        ]);

        const answersByUser = {};
        const scoresByUser = {};

        legacyAnswers.forEach((answer) => {
            if (!answersByUser[answer.user_id]) {
                answersByUser[answer.user_id] = [];
            }
            answersByUser[answer.user_id].push({
                question_id: answer.question_id,
                yes_no: answer.yes_no,
                if_yes_how_much_bother: answer.if_yes_how_much_bother || '',
                score: answer.score || 0,
            });
        });

        legacyScores.forEach((score) => {
            if (!scoresByUser[score.user_id]) {
                scoresByUser[score.user_id] = [];
            }
            scoresByUser[score.user_id].push({
                question_group_id: score.question_group_id,
                score: score.score || 0,
                max_score: score.max_score || 0,
                final_score: score.final_score || 0,
                avg_score: score.avg_score || 0,
                group_weight: score.group_weight || 0,
            });
        });

        const allUserIds = new Set([...Object.keys(answersByUser), ...Object.keys(scoresByUser)]);

        const recordsToInsert = [];

        Array.from(allUserIds).forEach((userId) => {
            const answers = answersByUser[userId] || [];
            const scores = scoresByUser[userId] || [];

            if (answers.length > 0 || scores.length > 0) {
                recordsToInsert.push({
                    user_id: parseInt(userId, 10),
                    answers: answers.length > 0 ? JSON.stringify(answers) : null,
                    scores: scores.length > 0 ? JSON.stringify(scores) : null,
                    created_at: new Date(),
                    updated_at: new Date(),
                });
            }
        });

        if (recordsToInsert.length > 0) {
            await queryInterface.bulkInsert('user_survey_question_answers', recordsToInsert);
        }
    },

    async down(queryInterface, Sequelize) {
        // Drop new table
        await queryInterface.dropTable('user_survey_question_answers');

        // Rename _bak tables back to original names
        await queryInterface.renameTable('user_survey_question_answers_bak', 'user_survey_question_answers');
        await queryInterface.renameTable('user_survey_question_answer_scores_bak', 'user_survey_question_answer_scores');
    },
};
