export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'Meetings',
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
            schedule_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'schedules',
                    key: 'id',
                },
            },
            slug: {
                type: DataTypes.STRING,
                unique: true,
            },
            duration: {
                type: DataTypes.INTEGER,
            },
            timezone: {
                type: DataTypes.STRING,
            },
            starts_at: {
                type: DataTypes.DATE,
            },
            ends_at: {
                type: DataTypes.DATE,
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
            tableName: 'meetings',
            indexes: [],
            scopes: {
                withSchedule: () => ({
                    include: [
                        {
                            model: sequelize.models.Schedules,
                            as: 'schedule',
                            attributes: { exclude: ['deleted_at'] },
                        },
                    ],
                }),
                withUser: (options) => ({
                    include: [
                        {
                            model: sequelize.models.Users.scope(options?.passScope ?? []),
                            as: 'user',
                            attributes: { exclude: ['deleted_at', 'password', 'google_id', 'apple_id'] },
                        },
                    ],
                }),
            },
        },
    );
    model.associate = () => {
        const { Meetings, Users, Schedules } = sequelize.models;

        Meetings.belongsTo(Schedules, { as: 'schedule', foreignKey: 'schedule_id' });

        Meetings.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });
    };

    return model;
};
