export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'Permissions',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            key: {
                type: DataTypes.STRING,
            },
            group_name: {
                type: DataTypes.STRING,
            },
            name: {
                type: DataTypes.STRING,
            },
        },
        {
            sequelize,
            timestamps: false,
            tableName: 'permissions',
            indexes: [],
        },
    );
    return model;
};
