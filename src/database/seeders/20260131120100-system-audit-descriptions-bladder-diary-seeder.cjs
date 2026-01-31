module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            { id: 57, description: 'Create Bladder Diary' },
            { id: 58, description: 'Update Bladder Diary' },
            { id: 59, description: 'Remove Bladder Diary' },
        ]),
    down: (queryInterface, Sequelize) =>
        queryInterface.bulkDelete('system_audit_descriptions', { id: [57, 58, 59] }, {}),
};
