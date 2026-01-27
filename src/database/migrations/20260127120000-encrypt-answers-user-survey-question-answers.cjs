const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.addColumn('user_survey_question_answers', 'encrypt_meta', {
            type: DataTypes.JSON,
            allowNull: true,
        });
        await queryInterface.changeColumn('user_survey_question_answers', 'answers', {
            type: DataTypes.TEXT,
            allowNull: true,
        });
    },

    async down(queryInterface) {
        await queryInterface.changeColumn('user_survey_question_answers', 'answers', {
            type: DataTypes.JSON,
            allowNull: true,
        });
        await queryInterface.removeColumn('user_survey_question_answers', 'encrypt_meta');
    },
};
