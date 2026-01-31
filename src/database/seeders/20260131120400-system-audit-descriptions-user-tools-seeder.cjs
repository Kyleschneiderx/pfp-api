module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('system_audit_descriptions', [{ id: 63, description: 'Update User Tools' }]),
    down: (queryInterface, Sequelize) =>
        queryInterface.bulkDelete('system_audit_descriptions', { id: 63 }, {}),
};
