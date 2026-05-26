const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {},
    columns: {
        in_person_visit: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            after: 'transcription_pending',
        },
        address_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'user_addresses',
                key: 'id',
            },
            after: 'in_person_visit',
        },
    },
    indexes: [],
});
