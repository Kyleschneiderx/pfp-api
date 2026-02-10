module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            { id: 68, description: 'Create Custom Form' },
            { id: 69, description: 'Update Custom Form' },
            { id: 70, description: 'Remove Custom Form' },
        ]),
    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('system_audit_descriptions', { id: [68, 69, 70] }, {}),
};
