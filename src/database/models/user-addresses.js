export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'UserAddresses',
        {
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
        },
        {
            sequelize,
            tableName: 'user_addresses',
            indexes: [
                {
                    name: 'user_addresses_user_id',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }],
                },
            ],
            paranoid: true,
        },
    );

    model.associate = () => {
        const { UserAddresses, Users } = sequelize.models;

        UserAddresses.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });
    };

    return model;
};
