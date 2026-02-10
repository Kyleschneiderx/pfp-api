export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'CustomForms',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            identifier: {
                type: DataTypes.STRING(36),
                allowNull: false,
                unique: true,
            },
            version: {
                type: DataTypes.INTEGER,
                allowNull: false,
                defaultValue: 1,
            },
            name: {
                type: DataTypes.STRING(255),
                allowNull: true,
            },
            schema: {
                type: DataTypes.JSON,
                allowNull: false,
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
            tableName: 'custom_forms',
            paranoid: true,
            deletedAt: 'deleted_at',
            indexes: [],
        },
    );

    model.associate = () => {};

    return model;
};
