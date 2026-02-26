const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.query(`
            UPDATE survey_question_groups
            SET value = description, description = NULL
        `);
    },

    async down(queryInterface) {
        await queryInterface.sequelize.query(`
            UPDATE survey_question_groups
            SET value = NULL, description = value
        `);
    },
};
