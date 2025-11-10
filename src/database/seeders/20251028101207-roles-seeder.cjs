module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('roles', [
            {
                id: 1,
                name: 'Admin',
            },
            {
                id: 2,
                name: 'User',
            },
            {
                id: 3,
                name: 'Provider',
            },
        ]),
    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('roles', null, {}),
};
