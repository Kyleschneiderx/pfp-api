export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'StripeWebhooks',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            event_type: {
                type: DataTypes.STRING(255),
            },
            data: {
                type: DataTypes.TEXT('long'),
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
            tableName: 'stripe_webhooks',
            indexes: [],
        },
    );

    return model;
};
