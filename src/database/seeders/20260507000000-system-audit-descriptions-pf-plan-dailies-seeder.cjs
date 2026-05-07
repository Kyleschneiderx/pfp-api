module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            { id: 75, description: 'Remove PF Plan Daily' },
            { id: 76, description: 'Reorder PF Plan Dailies' },
        ]),
    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('system_audit_descriptions', { id: [75, 76] }, {}),
};
