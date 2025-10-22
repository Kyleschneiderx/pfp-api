export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'CptCodes',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            code: {
                type: DataTypes.STRING(50),
                unique: true,
            },
            name: {
                type: DataTypes.STRING,
            },
            description: {
                type: DataTypes.STRING,
            },
            is_timed: {
                type: DataTypes.BOOLEAN,
            },
        },
        {
            sequelize,
            timestamps: false,
            tableName: 'cpt_codes',
            indexes: [],
        },
    );
    return model;
};
