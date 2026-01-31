module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            { id: 60, description: 'Create Bowel Diary' },
            { id: 61, description: 'Update Bowel Diary' },
            { id: 62, description: 'Remove Bowel Diary' },
        ]),
    down: (queryInterface, Sequelize) =>
        queryInterface.bulkDelete('system_audit_descriptions', { id: [60, 61, 62] }, {}),
};
