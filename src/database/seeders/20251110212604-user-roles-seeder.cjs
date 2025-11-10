module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('user_roles', [
            {
                user_id: 1,
                role_id: 1,
                created_at: new Date(),
                updated_at: new Date(),
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('user_roles', null, {}),
};
