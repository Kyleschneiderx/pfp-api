module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            {
                id: 46,
                description: 'Cancel Meeting',
            },
            {
                id: 47,
                description: 'Complete Meeting',
            },
            {
                id: 48,
                description: 'Draft Meeting',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('system_audit_descriptions', { id: [46, 47, 48] }, {}),
};
