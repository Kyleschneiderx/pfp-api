'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('meetings', 'transcription_pending', {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            after: 'transcription',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('meetings', 'transcription_pending');
    },
};
