'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('meetings', 'google_event_id', {
            type: Sequelize.STRING(255),
            allowNull: true,
        });

        await queryInterface.addColumn('meetings', 'google_event_synced_at', {
            type: Sequelize.DATE,
            allowNull: true,
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('meetings', 'google_event_synced_at');
        await queryInterface.removeColumn('meetings', 'google_event_id');
    },
};
