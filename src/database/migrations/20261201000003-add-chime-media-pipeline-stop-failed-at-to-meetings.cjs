'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('meetings', 'chime_media_pipeline_stop_failed_at', {
            type: Sequelize.DATE,
            allowNull: true,
            defaultValue: null,
            after: 'chime_media_pipeline_id',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('meetings', 'chime_media_pipeline_stop_failed_at');
    },
};
