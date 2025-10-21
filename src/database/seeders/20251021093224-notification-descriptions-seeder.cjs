module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('notification_descriptions', [
            {
                id: 17,
                type_id: 1,
                title: 'Visit Reminder',
                description: 'Your telehealth visit is tomorrow. Please check your appointment details in your app.',
            },
            {
                id: 18,
                type_id: 1,
                title: 'Visit Reminder',
                description: 'Your telehealth visit will start in 10 minutes.',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('notification_description', { id: [17, 18] }, {}),
};
