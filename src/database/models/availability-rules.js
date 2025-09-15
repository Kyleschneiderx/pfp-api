import { CONTENT_CATEGORIES_TYPE } from '../../constants/index.js';

export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'AvailabilityRules',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            availability_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'availabilities',
                    key: 'id',
                },
            },
            day: {
                type: DataTypes.INTEGER,
            },
            starts_at: {
                type: DataTypes.TIME,
            },
            ends_at: {
                type: DataTypes.TIME,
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
            tableName: 'availability_rules',
            indexes: [],
            scopes: {},
        },
    );
    model.associate = () => {};
    return model;
};
