export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'Roles',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            name: {
                type: DataTypes.STRING(50),
            },
        },
        {
            sequelize,
            timestamps: false,
            tableName: 'roles',
            indexes: [],
        },
    );
    return model;
};
