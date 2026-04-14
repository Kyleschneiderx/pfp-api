const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.addColumn('users', 'sendgrid_id', {
            type: DataTypes.STRING(100),
            allowNull: true,
            after: 'klaviyo_id',
        });

        await queryInterface.addIndex('users', ['sendgrid_id'], {
            name: 'users_sendgrid_id_index',
            unique: false,
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('users', 'users_sendgrid_id_index');
        await queryInterface.removeColumn('users', 'sendgrid_id');
    },
};
