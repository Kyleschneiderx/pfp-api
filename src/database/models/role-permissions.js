export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'RolePermissions',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            role_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'roles',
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
            tableName: 'role_permissions',
            indexes: [],
        },
    );
    model.associate = () => {
        const { RolePermissions, Permissions } = sequelize.models;

        RolePermissions.belongsTo(Permissions, { as: 'permission', foreignKey: 'permission_id' });
    };
    return model;
};
