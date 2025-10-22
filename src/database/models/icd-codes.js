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
                type: DataTypes.STRING,
            },
            description: {
                type: DataTypes.STRING,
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
