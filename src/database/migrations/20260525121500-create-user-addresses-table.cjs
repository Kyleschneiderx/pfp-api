const { DataTypes } = require('sequelize');

const table = 'user_addresses';
const schema = {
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
    line1: {
        type: DataTypes.STRING(255),
    },
    line2: {
        type: DataTypes.STRING(255),
    },
    city: {
        type: DataTypes.STRING(150),
    },
    state: {
        type: DataTypes.STRING(150),
    },
    postal_code: {
        type: DataTypes.STRING(50),
    },
    country: {
        type: DataTypes.STRING(150),
    },
    latitude: {
        type: DataTypes.DECIMAL(10, 8),
    },
    longitude: {
        type: DataTypes.DECIMAL(11, 8),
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
};

module.exports = {
    async up(queryInterface) {
        await queryInterface.createTable(table, schema);
        await queryInterface.addIndex(table, ['user_id'], {
            name: 'user_addresses_user_id',
            using: 'BTREE',
        });
        await queryInterface.sequelize.query(`
            ALTER TABLE ${table}
            ADD COLUMN location_index POINT
                GENERATED ALWAYS AS (
                    CASE
                        WHEN latitude IS NOT NULL AND longitude IS NOT NULL
                            THEN POINT(longitude, latitude)
                        ELSE ST_GeomFromText('POINT(181 91)')
                    END
                ) STORED NOT NULL,
            ADD SPATIAL INDEX user_addresses_location_spatial (location_index)
        `);
    },
    async down(queryInterface) {
        await queryInterface.dropTable(table);
    },
};
