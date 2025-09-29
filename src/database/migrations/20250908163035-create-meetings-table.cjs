const { DataTypes } = require('sequelize');
const createMigration = require('../../utils/sequelize-migration.cjs');

module.exports = createMigration({
    table: 'meetings',
    schema: {
        id: {
            autoIncrement: true,
            type: DataTypes.INTEGER,
            primaryKey: true,
        },
        user_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'users',
                key: 'id',
            },
        },
        schedule_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'schedules',
                key: 'id',
            },
        },
        slug: {
            type: DataTypes.STRING,
            unique: true,
        },
        duration: {
            type: DataTypes.INTEGER,
        },
        timezone: {
            type: DataTypes.STRING,
        },
        soap_notes: {
            type: DataTypes.TEXT,
        },
        cancel_note: {
            type: DataTypes.TEXT,
        },
        status_id: {
            type: DataTypes.INTEGER,
            references: {
                model: 'statuses',
                key: 'id',
            },
        },
        stripe_price_id: {
            type: DataTypes.STRING,
        },
        encrypt_meta: {
            type: DataTypes.JSON,
        },
        starts_at: {
            type: DataTypes.DATE,
        },
        ends_at: {
            type: DataTypes.DATE,
        },

        canceled_at: {
            type: DataTypes.DATE,
        },
        completed_at: {
            type: DataTypes.DATE,
        },
        created_at: {
            type: DataTypes.DATE,
        },
        updated_at: {
            type: DataTypes.DATE,
        },
        deleted_at: {
            type: DataTypes.DATE,
        },
    },
    columns: {},
    indexes: [],
});
