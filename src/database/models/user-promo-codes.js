export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'UserPromoCodes',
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
            promo_code_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'promo_codes',
                    key: 'id',
                },
            },
            percent_off: {
                type: DataTypes.INTEGER,
                defaultValue: 0,
            },
            claim_batch: {
                type: DataTypes.INTEGER,
                defaultValue: 1,
            },
            inviter_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            payment_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'user_subscriptions',
                    key: 'id',
                },
            },
            stripe_payment_intent_id: {
                type: DataTypes.STRING,
            },
            expires_at: {
                type: DataTypes.DATE,
            },
            claimed_at: {
                type: DataTypes.DATE,
            },
            is_user_upgradable: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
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
            tableName: 'user_promo_codes',
            indexes: [],
        },
    );
    model.associate = () => {
        const { UserPromoCodes, PromoCodes, Users, UserProfiles } = sequelize.models;

        UserPromoCodes.belongsTo(PromoCodes, { as: 'promo_code', foreignKey: 'promo_code_id' });

        UserPromoCodes.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });

        UserPromoCodes.belongsTo(UserProfiles, { as: 'user_profile', through: { as: 'user' }, foreignKey: 'user_id', targetKey: 'user_id' });

        UserPromoCodes.belongsTo(UserProfiles, { as: 'inviter_profile', through: { as: 'user' }, foreignKey: 'inviter_id', targetKey: 'user_id' });
    };
    return model;
};
