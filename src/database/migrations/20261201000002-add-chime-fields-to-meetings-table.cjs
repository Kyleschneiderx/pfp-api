'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('meetings', 'chime_meeting_id', {
            type: Sequelize.STRING(255),
            allowNull: true,
            defaultValue: null,
            after: 'slug',
        });
        await queryInterface.addColumn('meetings', 'chime_media_pipeline_id', {
            type: Sequelize.STRING(255),
            allowNull: true,
            defaultValue: null,
            after: 'slug',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('meetings', 'chime_media_pipeline_id');
        await queryInterface.removeColumn('meetings', 'chime_meeting_id');
    },
};
