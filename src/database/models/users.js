import { Op } from 'sequelize';
import { USER_ACCOUNT_TYPE_ID } from '../../constants/index.js';
import { notifyUserIdsForSendgridSync } from '../../utils/sendgrid-user-sync-bridge.js';

function userIdsFromBulkUpdateWhere(where) {
    if (!where || typeof where !== 'object') {
        return [];
    }
    if (typeof where.id === 'number') {
        return [where.id];
    }
    if (where.id?.[Op.in] && Array.isArray(where.id[Op.in])) {
        return where.id[Op.in];
    }
    return [];
}

function scheduleSendgridSyncAfterCommit(userIds, transaction) {
    if (!userIds?.length) {
        return;
    }
    const run = () => notifyUserIdsForSendgridSync(userIds);
    if (transaction && typeof transaction.afterCommit === 'function') {
        transaction.afterCommit(run);
    } else {
        run();
    }
}

export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'Users',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            email: {
                type: DataTypes.STRING(150),
            },
            password: {
                type: DataTypes.STRING(150),
            },
            guest_id: {
                type: DataTypes.STRING(150),
            },
            twofa_secret: {
                type: DataTypes.STRING,
            },
            type_id: {
                type: DataTypes.INTEGER,
                comment: 'see users_types table',
                references: {
                    model: 'user_types',
                    key: 'id',
                },
            },
            account_type_id: {
                type: DataTypes.INTEGER,
                comment: 'see account_types table',
                references: {
                    model: 'account_types',
                    key: 'id',
                },
            },
            google_id: {
                type: DataTypes.STRING(100),
            },
            apple_id: {
                type: DataTypes.STRING(100),
            },
            provider_id: {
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
            stripe_id: {
                type: DataTypes.STRING(100),
            },
            default_card_id: {
                type: DataTypes.STRING(100),
            },
            stripe_account_id: {
                type: DataTypes.STRING(100),
            },
            stripe_charges_enabled: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            stripe_payouts_enabled: {
                type: DataTypes.BOOLEAN,
                defaultValue: false,
            },
            stripe_requirements: {
                type: DataTypes.JSON,
            },
            stripe_onboarded_at: {
                type: DataTypes.DATE,
            },
            klaviyo_id: {
                type: DataTypes.STRING(100),
            },
            sendgrid_id: {
                type: DataTypes.STRING(100),
            },
            sendgrid_job_id: {
                type: DataTypes.STRING(100),
            },
            metadata: {
                type: DataTypes.JSON,
                defaultValue: {},
                allowNull: false,
            },
            status_id: {
                type: DataTypes.INTEGER,
                comment: 'see statuses table',
                references: {
                    model: 'statuses',
                    key: 'id',
                },
            },
            encrypt_meta: {
                type: DataTypes.JSON,
            },
            last_login_at: {
                type: DataTypes.DATE,
            },
            verified_at: {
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
            tableName: 'users',
            indexes: [
                {
                    name: 'users_email',
                    using: 'BTREE',
                    fields: [{ name: 'email' }],
                },
                {
                    name: 'users_account_type_id',
                    using: 'BTREE',
                    fields: [{ name: 'account_type_id' }],
                },
                {
                    name: 'users_type_id',
                    using: 'BTREE',
                    fields: [{ name: 'type_id' }],
                },
                {
                    name: 'users_status_id',
                    using: 'BTREE',
                    fields: [{ name: 'status_id' }],
                },
            ],
            scopes: {
                withProfile: () => ({
                    include: [
                        {
                            model: sequelize.models.UserProfiles,
                            as: 'user_profile',
                            attributes: {
                                exclude: ['deleted_at'],
                            },
                            where: {},
                        },
                    ],
                }),
                withoutFields: (fields) => ({
                    attributes: {
                        exclude: fields ?? [],
                    },
                }),
            },
            hooks: {
                // TEMP: hook-driven sync disabled — contacts are added explicitly via MailingListService
                beforeCreate(instance) {
                    // if (instance.account_type_id === USER_ACCOUNT_TYPE_ID && instance.email) {
                    //     instance._syncSendgridMarketingLists = true;
                    // }
                    void instance;
                },
                beforeUpdate(instance) {
                    // if (instance.changed('type_id') && instance.account_type_id === USER_ACCOUNT_TYPE_ID) {
                    //     instance._syncSendgridMarketingLists = true;
                    // }
                    void instance;
                },
                afterSave(instance, options) {
                    // if (!instance._syncSendgridMarketingLists) {
                    //     return;
                    // }
                    // delete instance._syncSendgridMarketingLists;
                    // scheduleSendgridSyncAfterCommit([instance.id], options.transaction);
                    void instance;
                    void options;
                },
                async afterBulkUpdate(options) {
                    // if (options?.attributes?.type_id === undefined) {
                    //     return;
                    // }
                    // const ids = userIdsFromBulkUpdateWhere(options.where);
                    // scheduleSendgridSyncAfterCommit(ids, options.transaction);
                    void options;
                },
            },
        },
    );
    model.associate = () => {
        const { Users, UserProfiles, UserTypes, AccountTypes, Statuses, UserRoles, UserSurveyQuestionAnswers, Waitlist, PfPlans, UserAddresses } =
            sequelize.models;

        Users.belongsTo(Users, { as: 'provider', foreignKey: 'provider_id' });

        Users.hasOne(UserProfiles, { as: 'user_profile', foreignKey: 'user_id' });

        Users.hasMany(UserAddresses, { as: 'addresses', foreignKey: 'user_id' });

        Users.belongsTo(UserTypes, { as: 'user_type', foreignKey: 'type_id' });

        Users.belongsTo(Statuses, { as: 'status', foreignKey: 'status_id' });

        Users.belongsTo(AccountTypes, { as: 'account_type', foreignKey: 'account_type_id' });

        Users.hasMany(UserRoles, { as: 'roles', foreignKey: 'user_id' });

        Users.hasOne(UserSurveyQuestionAnswers, { as: 'user_survey', foreignKey: 'user_id' });

        Users.hasOne(Waitlist, { as: 'waitlist', foreignKey: 'user_id' });

        Users.hasOne(PfPlans, { as: 'personalized_pf_plan', foreignKey: 'user_id' });
    };
    return model;
};
