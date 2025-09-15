import { CONTENT_CATEGORIES_TYPE } from '../../constants/index.js';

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
            availability_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'availabilities',
                    key: 'id',
                },
            },
            name: {
                type: DataTypes.STRING,
            },
            description: {
                type: DataTypes.TEXT,
            },
            slug: {
                type: DataTypes.STRING,
                unique: true,
            },
            duration: {
                type: DataTypes.INTEGER,
            },
            availability_metadata: {
                type: DataTypes.JSON,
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
                withAvailability: () => ({
                    include: [
                        {
                            model: sequelize.models.Availabilities,
                            as: 'availability',
                            attributes: { exclude: ['deleted_at'] },
                        },
                    ],
                }),
            },
        },
    );
    model.associate = () => {};

    const { Schedules, Availabilities } = sequelize.models;

    Schedules.belongsTo(Availabilities, { as: 'availability', foreignKey: 'availability_id' });

    return model;
};
