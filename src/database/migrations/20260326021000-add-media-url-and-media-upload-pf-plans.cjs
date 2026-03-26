module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn('pf_plans', 'media_url', {
            type: Sequelize.STRING(300),
            after: 'photo',
        });
        await queryInterface.addColumn('pf_plans', 'media_upload', {
            type: Sequelize.STRING(300),
            after: 'media_url',
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('pf_plans', 'media_upload');
        await queryInterface.removeColumn('pf_plans', 'media_url');
    },
};
