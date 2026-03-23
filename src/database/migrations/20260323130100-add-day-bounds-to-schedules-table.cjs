const { DataTypes } = require('sequelize');

/**
 * Backfill: rows with month bounds from Phase 2 get whole-month semantics —
 * start on the 1st of month_start through the last calendar day of month_end.
 */
module.exports = {
    async up(queryInterface) {
        await queryInterface.addColumn('schedules', 'day_start', {
            type: DataTypes.SMALLINT,
            allowNull: true,
            after: 'month_end',
        });
        await queryInterface.addColumn('schedules', 'day_end', {
            type: DataTypes.SMALLINT,
            allowNull: true,
            after: 'day_start',
        });

        await queryInterface.sequelize.query(`
            UPDATE schedules
            SET
                day_start = 1,
                day_end = DAY(LAST_DAY(CONCAT(2001, '-', LPAD(month_end, 2, '0'), '-01')))
            WHERE month_start IS NOT NULL
              AND month_end IS NOT NULL
        `);
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('schedules', 'day_end');
        await queryInterface.removeColumn('schedules', 'day_start');
    },
};
