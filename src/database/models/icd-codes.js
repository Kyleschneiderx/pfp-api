export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'IcdCodes',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            code: {
                type: DataTypes.STRING(50),
            },
            name: {
                type: DataTypes,
            },
            description: {
                type: DataTypes,
            },
        },
        {
            sequelize,
            timestamps: false,
            tableName: 'icd_codes',
            indexes: [],
        },
    );
    return model;
};
