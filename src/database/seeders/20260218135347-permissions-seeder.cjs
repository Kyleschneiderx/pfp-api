module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('permissions', [
            {
                key: 'invite_stats',
                group_name: 'Dashboard',
                name: 'Invite Stats Dashboard',
            },
            {
                key: 'visit_payment_stats',
                group_name: 'Dashboard',
                name: 'Visit Payment Stats Dashboard',
            },
            {
                key: 'visit_stats',
                group_name: 'Dashboard',
                name: 'Visit Stats Dashboard',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('permissions', null, {}),
};
