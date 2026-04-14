const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.addColumn('users', 'sendgrid_job_id', {
            type: DataTypes.STRING(100),
            allowNull: true,
            after: 'sendgrid_id',
        });

        await queryInterface.addIndex('users', ['sendgrid_job_id'], {
            name: 'users_sendgrid_job_id_index',
            unique: false,
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('users', 'users_sendgrid_job_id_index');
        await queryInterface.removeColumn('users', 'sendgrid_job_id');
    },
};
