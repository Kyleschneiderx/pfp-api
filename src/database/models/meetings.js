export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'Meetings',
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
            provider_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            schedule_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'schedules',
                    key: 'id',
                },
            },
            slug: {
                type: DataTypes.STRING,
                unique: true,
            },
            chime_meeting_id: {
                type: DataTypes.STRING,
            },
            chime_media_pipeline_id: {
                type: DataTypes.STRING,
            },
            chime_media_pipeline_stop_failed_at: {
                type: DataTypes.DATE,
            },
            duration: {
                type: DataTypes.INTEGER,
            },
            timezone: {
                type: DataTypes.STRING,
            },
            stripe_price_id: {
                type: DataTypes.STRING,
            },
            stripe_coupon_id: {
                type: DataTypes.STRING,
            },
            amount: {
                type: DataTypes.DECIMAL(10, 2),
                defaultValue: 0,
            },
            amount_paid: {
                type: DataTypes.DECIMAL(10, 2),
                defaultValue: 0,
            },
            amount_refunded: {
                type: DataTypes.DECIMAL(10, 2),
                defaultValue: 0,
            },
            platform_fee_amount: {
                type: DataTypes.DECIMAL(10, 2),
                defaultValue: 0,
            },
            benefit_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'user_promo_codes',
                    key: 'id',
                },
            },
            has_patient_entered: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            transaction_id: {
                type: DataTypes.STRING,
            },
            transcription: {
                type: DataTypes.TEXT('long'),
            },
            transcription_pending: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            in_person_visit: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            address_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'user_addresses',
                    key: 'id',
                },
                allowNull: true,
            },
            soap_notes: {
                type: DataTypes.STRING,
            },
            cancel_note: {
                type: DataTypes.TEXT,
            },
            google_event_id: {
                type: DataTypes.STRING(255),
                allowNull: true,
            },
            google_event_synced_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            status_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'statuses',
                    key: 'id',
                },
            },
            starts_at: {
                type: DataTypes.DATE,
            },
            ends_at: {
                type: DataTypes.DATE,
            },
            canceled_at: {
                type: DataTypes.DATE,
            },
            completed_at: {
                type: DataTypes.DATE,
            },
            encrypt_meta: {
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
            tableName: 'meetings',
            indexes: [],
            scopes: {
                withSchedule: (options) => ({
                    include: [
                        {
                            model: sequelize.models.Schedules.scope(options?.passScope ?? []),
                            as: 'schedule',
                            attributes: { exclude: ['deleted_at'] },
                        },
                    ],
                }),
                withUser: (options) => ({
                    include: [
                        {
                            model: sequelize.models.Users.scope(options?.passScope ?? []),
                            as: 'user',
                            attributes: { exclude: ['deleted_at', 'password', 'google_id', 'apple_id'] },
                        },
                    ],
                }),
                withProfile: () => ({
                    include: [
                        {
                            model: sequelize.models.UserProfiles,
                            as: 'user_profile',
                            attributes: {
                                exclude: ['deleted_at'],
                            },
                            required: true,
                        },
                    ],
                }),
                withStatus: () => ({
                    include: [
                        {
                            model: sequelize.models.Statuses,
                            as: 'status',
                        },
                    ],
                }),
                withBenefit: () => ({
                    include: [
                        {
                            association: 'benefit',
                        },
                    ],
                }),
            },
        },
    );
    model.associate = () => {
        const { Meetings, Users, Schedules, UserProfiles, Statuses, UserPromoCodes, UserAddresses } = sequelize.models;

        Meetings.belongsTo(Schedules, { as: 'schedule', foreignKey: 'schedule_id' });

        Meetings.belongsTo(Statuses, { as: 'status', foreignKey: 'status_id' });

        Meetings.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });

        Meetings.belongsTo(Users, { as: 'provider', foreignKey: 'provider_id' });

        Meetings.belongsTo(UserPromoCodes, { as: 'benefit', foreignKey: 'benefit_id' });

        Meetings.belongsTo(UserProfiles, {
            as: 'user_profile',
            through: {
                model: Users,
                as: 'user',
            },
            foreignKey: 'user_id',
            targetKey: 'user_id',
        });

        Meetings.belongsTo(UserAddresses, { as: 'address', foreignKey: 'address_id' });
    };

    return model;
};
