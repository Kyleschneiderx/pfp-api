const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.addColumn('schedules', 'month_start', {
            type: DataTypes.SMALLINT,
            allowNull: true,
            after: 'is_active',
        });
        await queryInterface.addColumn('schedules', 'month_end', {
            type: DataTypes.SMALLINT,
            allowNull: true,
            after: 'month_start',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('schedules', 'month_start');
        await queryInterface.removeColumn('schedules', 'month_end');
    },
};
