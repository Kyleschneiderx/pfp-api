export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'Schedules',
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
            description: {
                type: DataTypes.TEXT,
            },
            timezone: {
                type: DataTypes.STRING,
            },
            availabilities: {
                type: DataTypes.JSON,
            },
            is_active: {
                type: DataTypes.BOOLEAN,
                defaultValue: true,
            },
            month_start: {
                type: DataTypes.SMALLINT,
                allowNull: true,
            },
            month_end: {
                type: DataTypes.SMALLINT,
                allowNull: true,
            },
            day_start: {
                type: DataTypes.SMALLINT,
                allowNull: true,
            },
            day_end: {
                type: DataTypes.SMALLINT,
                allowNull: true,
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
            tableName: 'schedules',
            indexes: [],
            scopes: {
                withProfile: () => ({
                    include: [
                        {
                            model: sequelize.models.UserProfiles,
                            as: 'user_profile',
                            attributes: {
                                exclude: ['deleted_at'],
                            },
                            required: true,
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
                withMeetings: (options) => ({
                    include: [
                        {
                            model: sequelize.models.Meetings,
                            as: 'meetings',
                            attributes: ['id', 'starts_at', 'ends_at', 'duration'],
                            where: options?.where,
                            separate: true,
                        },
                    ],
                }),
            },
        },
    );
    model.associate = () => {
        const { Schedules, Users, UserProfiles, Meetings } = sequelize.models;

        Schedules.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });

        Schedules.belongsTo(UserProfiles, {
            as: 'user_profile',
            through: {
                model: Users,
                as: 'user',
            },
            foreignKey: 'user_id',
            targetKey: 'user_id',
        });

        Schedules.hasMany(Meetings, {
            as: 'meetings',
            foreignKey: 'schedule_id',
        });
    };

    return model;
};
