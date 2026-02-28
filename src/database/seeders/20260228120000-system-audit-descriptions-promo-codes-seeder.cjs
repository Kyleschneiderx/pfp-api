module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [
            { id: 71, description: 'Create Promo Code' },
            { id: 72, description: 'Update Promo Code' },
            { id: 73, description: 'Remove Promo Code' },
            { id: 74, description: 'Claim Promo Code' },
        ]),
    down: (queryInterface, Sequelize) =>
        queryInterface.bulkDelete('system_audit_descriptions', { id: [71, 72, 73, 74] }, {}),
};
