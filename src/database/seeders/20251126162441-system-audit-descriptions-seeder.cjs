module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            {
                id: 56,
                description: 'Join Meeting',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('system_audit_descriptions', { id: 56 }, {}),
};
