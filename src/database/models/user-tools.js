export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'UserTools',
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
            bladder_diary_enabled: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            bowel_diary_enabled: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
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
            tableName: 'user_tools',
            indexes: [
                {
                    name: 'user_tools_user_id',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }],
                    unique: true,
                },
            ],
            paranoid: true,
        },
    );
    model.associate = () => {
        const { UserTools, Users } = sequelize.models;
        UserTools.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });
    };
    return model;
};
