module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            {
                id: 49,
                description: 'Create Admin Account',
            },
            {
                id: 50,
                description: 'Update Admin Account',
            },
            {
                id: 51,
                description: 'Remove Admin Account',
            },
            {
                id: 52,
                description: 'Create Provider Account',
            },
            {
                id: 53,
                description: 'Update Provider Account',
            },
            {
                id: 54,
                description: 'Remove Provider Account',
            },
            {
                id: 55,
                description: 'Change Account Password',
            },
        ]),
    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('system_audit_descriptions', { id: [49, 50, 51, 52, 53, 54, 55] }, {}),
};
