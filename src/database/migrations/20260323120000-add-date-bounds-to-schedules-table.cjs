const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.addColumn('schedules', 'date_start', {
            type: DataTypes.DATEONLY,
            allowNull: true,
            after: 'is_active',
        });
        await queryInterface.addColumn('schedules', 'date_end', {
            type: DataTypes.DATEONLY,
            allowNull: true,
            after: 'date_start',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('schedules', 'date_end');
        await queryInterface.removeColumn('schedules', 'date_start');
    },
};
