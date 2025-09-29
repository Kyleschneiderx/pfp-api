module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('statuses', [
            {
                id: 6,
                value: 'Upcoming',
            },
            {
                id: 7,
                value: 'Incomplete',
            },
            {
                id: 8,
                value: 'Complete',
            },
            {
                id: 9,
                value: 'Canceled',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('statuses', { id: [6, 7, 8, 9] }, {}),
};
