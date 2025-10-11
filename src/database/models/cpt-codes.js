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
            },
            name: {
                type: DataTypes,
            },
            description: {
                type: DataTypes,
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
