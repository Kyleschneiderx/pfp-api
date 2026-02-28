export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'PromoCodes',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            code: {
                type: DataTypes.STRING,
                unique: true,
            },
            times_to_claim: {
                type: DataTypes.INTEGER,
            },
            total_claimed: {
                type: DataTypes.INTEGER,
                defaultValue: 0,
            },
            voucher_to_generate: {
                type: DataTypes.INTEGER,
            },
            percent_off: {
                type: DataTypes.INTEGER,
                defaultValue: 0,
            },
            expires_at: {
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
            tableName: 'promo_codes',
            indexes: [],
        },
    );
    model.associate = () => {};
    return model;
};
