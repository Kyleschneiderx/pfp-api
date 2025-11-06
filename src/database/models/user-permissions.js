export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'UserPermissions',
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
            permission_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'permissions',
                    key: 'id',
                },
            },
            is_active: {
                type: DataTypes.BOOLEAN,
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
            tableName: 'user_permissions',
            indexes: [],
        },
    );
    model.associate = () => {
        const { UserPermissions, Permissions } = sequelize.models;

        UserPermissions.belongsTo(Permissions, { as: 'permission', foreignKey: 'permission_id' });
    };
    return model;
};
