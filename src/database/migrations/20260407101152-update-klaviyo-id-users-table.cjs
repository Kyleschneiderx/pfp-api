const { DataTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.removeConstraint('users', 'klaviyo_id');

        await queryInterface.addIndex('users', ['klaviyo_id'], {
            name: 'users_klaviyo_id_index',
            unique: false,
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex('users', 'users_klaviyo_id_index');

        await queryInterface.addConstraint('users', ['klaviyo_id'], {
            type: 'unique',
            name: 'klaviyo_id',
        });
    },
};
