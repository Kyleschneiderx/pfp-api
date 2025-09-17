export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'Availabilities',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            user_id: {
                type: DataTypes.INTEGER,
                comment: 'see users table',
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            name: {
                type: DataTypes.STRING,
            },
            timezone: {
                type: DataTypes.STRING,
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
            tableName: 'availabilities',
            indexes: [],
            scopes: {
                withRules: (options = {}) => ({
                    include: [
                        {
                            model: sequelize.models.AvailabilityRules,
                            as: 'rules',
                            attributes: { exclude: ['deleted_at'] },
                            order: options.order ?? [['day', 'ASC']],
                            separate: options.separate ?? false,
                        },
                    ],
                }),
            },
        },
    );
    model.associate = () => {
        const { AvailabilityRules, Availabilities } = sequelize.models;

        Availabilities.hasMany(AvailabilityRules, { as: 'rules', foreignKey: 'availability_id' });
    };
    return model;
};
