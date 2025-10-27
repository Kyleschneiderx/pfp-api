module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('stripe_settings', [
            {
                key: 'visit_product_id',
                value: '',
            },
            {
                key: 'discount_coupon_id',
                value: '',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('stripe_settings', null, {}),
};
