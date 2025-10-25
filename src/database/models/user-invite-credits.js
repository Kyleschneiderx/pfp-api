export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'UserInviteCredits',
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
            inviter_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            invitee_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            claimer_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            type: {
                type: DataTypes.STRING(50),
            },
            claimed_at: {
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
            tableName: 'user_invite_credits',
            indexes: [],
            scopes: {},
        },
    );
    model.associate = () => {
        const { UserInviteCredits, Users } = sequelize.models;

        UserInviteCredits.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });

        UserInviteCredits.belongsTo(Users, { as: 'inviter', foreignKey: 'inviter_id' });

        UserInviteCredits.belongsTo(Users, { as: 'invitee', foreignKey: 'invitee_id' });

        UserInviteCredits.belongsTo(Users, { as: 'claimer', foreignKey: 'claimer_id' });
    };
    return model;
};
