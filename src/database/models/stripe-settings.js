export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'StripeSettings',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            key: {
                type: DataTypes.STRING,
            },
            value: {
                type: DataTypes.STRING,
            },
        },
        {
            sequelize,
            timestamps: false,
            tableName: 'stripe_settings',
            indexes: [],
        },
    );
    model.getSettings = () => {
        const settings = {};
        this.forEach((setting) => {
            settings[setting.key] = setting.value;
        });
        return settings;
    };
    return model;
};
