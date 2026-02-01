module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            { id: 64, description: 'View Bladder Diary' },
            { id: 65, description: 'View Bowel Diary' },
            { id: 66, description: 'List Bladder Diary' },
            { id: 67, description: 'List Bowel Diary' },
        ]),
    down: (queryInterface, Sequelize) =>
        queryInterface.bulkDelete('system_audit_descriptions', { id: [64, 65, 66, 67] }, {}),
};
