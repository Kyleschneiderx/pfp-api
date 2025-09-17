module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            {
                id: 37,
                description: 'Create Schedule Availability',
            },
            {
                id: 38,
                description: 'Update Schedule Availability',
            },
            {
                id: 39,
                description: 'Remove Schedule Availability',
            },
            {
                id: 40,
                description: 'Create Schedule',
            },
            {
                id: 41,
                description: 'Update Schedule',
            },
            {
                id: 42,
                description: 'Remove Schedule',
            },
            {
                id: 43,
                description: 'Create Meeting',
            },
            {
                id: 44,
                description: 'Update Meeting',
            },
            {
                id: 45,
                description: 'Remove Meeting',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('system_audit_descriptions', { id: [37, 38, 39, 40, 41, 42, 43, 44, 45] }, {}),
};
