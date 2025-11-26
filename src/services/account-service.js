import { ADMIN_ACCOUNT_TYPE_ID, FREE_USER_TYPE_ID } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class AccountService {
    constructor({ logger, database, password, helper, queryBuilder }) {
        this.database = database;
        this.logger = logger;
        this.password = password;
        this.helper = helper;
        this.queryBuilder = queryBuilder;
    }

    /**
     * Create user account
     * @param {object} data
     * @param {string} data.email User account email address
     * @param {string} data.password User account password
     * @param {string} data.name User account full name
     * @param {string} data.birthdate User account birthdate
     * @param {string} data.contactNumber User account contact number
     * @param {string=} data.description User account description
     * @param {number} data.typeId User account user type id
     * @param {object=} data.photo User account photo
     * @param {number} data.statusId User account status id
     * @param {Date=} data.verified_at User account verified date
     * @returns {Promise<Users>} Users model instance
     * @throws {InternalServerError} If failed to process photo
     * @throws {InternalServerError} If failed to create user account
     */
    async create(data) {
        const t = await this.database.transaction();
        try {
            const user = await this.database.models.Users.create(
                {
                    email: data.email,
                    password: this.password.generate(data.password),
                    type_id: FREE_USER_TYPE_ID,
                    account_type_id: ADMIN_ACCOUNT_TYPE_ID,
                    user_profile: {
                        name: data.name,
                        contact_number: data.contact_number,
                        birthdate: data.birthdate,
                        description: data.description,
                        npi: data.npi,
                        license: data.license,
                        photo: JSON.stringify(data.photo),
                    },
                    roles: [{ role_id: data.role_id }],
                },
                {
                    include: [{ association: 'user_profile' }, { association: 'roles' }],
                    transaction: t,
                },
            );

            await t.commit();

            return user;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to create account', error);
        }
    }

    async update(user, data) {
        const t = await this.database.transaction();
        try {
            await Promise.all([
                user.update(
                    {
                        email: data.email,
                    },
                    {
                        transaction: t,
                    },
                ),
                user.user_profile.update(
                    {
                        name: data.name,
                        contact_number: data.contact_number,
                        birthdate: data.birthdate,
                        description: data.description,
                        npi: data.npi,
                        license: data.license,
                        photo: JSON.stringify(data.photo),
                    },
                    {
                        transaction: t,
                    },
                ),
            ]);

            await t.commit();

            return user;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to update account', error);
        }
    }

    async get(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const rows = await this.database.models.Users.findOne({
                ...builder.allowedInclude(['user_profile', 'roles']),
                where: {
                    ...builder.allowedFilter('id'),
                    ...builder.allowedFilter('email'),
                    ...builder.allowedFilter('account_type_id'),
                },
            });

            return rows;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get account', error);
        }
    }

    async getAll(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const rows = await this.database.models.Users.findAll({
                ...builder.allowedInclude(['user_profile']),
                where: {
                    ...builder.allowedFilter('id'),
                    ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                    ...builder.allowedSearch(['name', 'description', 'email']),
                    ...builder.allowedFilter('account_type_id'),
                },
            });

            return rows;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get accounts', error);
        }
    }

    async list(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const list = builder.paginateResult(
                await this.database.models.Users.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    ...builder.allowedPaginate(),
                    ...builder.allowedInclude([
                        'user_profile',
                        [
                            'roles',
                            () => ({
                                where: {
                                    ...builder.allowedFilter('role_id'),
                                },
                                required: true,
                            }),
                        ],
                    ]),
                    where: {
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                        ...builder.allowedSearch(['name', 'description', 'email']),
                        ...builder.allowedFilter('account_type_id'),
                    },
                    order: filter.sort
                        ? this.helper.parseSortList(
                              filter.sort,
                              {
                                  id: undefined,
                                  name: undefined,
                              },
                              this.database,
                          )
                        : [['id', 'DESC']],
                }),
            );

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get accounts', error);
        }
    }

    async changePassword(user, password) {
        const t = await this.database.transaction();
        try {
            user.password = this.password.generate(password);

            await user.save({ transaction: t });

            await t.commit();

            return user;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to change password', error);
        }
    }

    /**
     * Reset account two-factor authentication
     *
     * @param {Users} user Users model instance
     * @returns {Promise<Users>} Users model instance
     * @throws {InternalServerError} If failed to reset two-factor authentication
     */
    async resetTwoFactorAuthentication(user) {
        const t = await this.database.transaction();
        try {
            const encryptMeta = user.encrypt_meta;

            delete encryptMeta?.twofa_secret;

            user.twofa_secret = null;
            user.encrypt_meta = encryptMeta;

            await user.save({ transaction: t });

            await t.commit();

            return user;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to reset two-factor authentication', error);
        }
    }

    /**
     * Get account permissions
     *
     * @param {Users} account Users
     * @returns {Promise<UserPermissions[]>} UserPermissions types model
     * @throws {InternalServerError} If failed to get account permissions
     */
    async getPermissions(account) {
        try {
            await account.reload({ include: [{ association: 'roles' }] });

            const [rolePermissions, accountPermissions] = await Promise.all([
                this.database.models.RolePermissions.findAll({
                    nest: true,
                    subQuery: false,
                    raw: true,
                    where: {
                        role_id: account.roles[0].role_id,
                    },
                    include: [{ association: 'permission' }],
                }),
                this.database.models.UserPermissions.findAll({
                    nest: true,
                    subQuery: false,
                    raw: true,
                    where: {
                        user_id: account.id,
                    },
                    include: [{ association: 'permission' }],
                }),
            ]);

            const mergedPermission = Array.from(
                new Map(
                    [...rolePermissions, ...accountPermissions].map((permission) => {
                        const clean = { ...permission };
                        delete clean.user_id;
                        delete clean.role_id;
                        return [permission.permission_id, { ...clean, user_id: account.id }];
                    }),
                ).values(),
            ).filter((permission) => permission.is_active);

            return mergedPermission;
        } catch (error) {
            this.logger.error('Failed to get account permissions', error);

            throw new exceptions.InternalServerError('Failed to get account permissions', error);
        }
    }

    /**
     * Update account permission
     *
     * @param {Users} Account Users
     * @param {Permissions} permission Permission id
     * @param {boolean} isActive Permission state
     * @returns {Promise<UserPermissions>}
     * @throws {InternalServerError} If failed to update account permission
     */
    async updatePermission(account, permission, isActive) {
        const t = await this.database.transaction();
        try {
            const [accountPermission, isCreated] = await this.database.models.UserPermissions.findOrCreate({
                where: { user_id: account.id, permission_id: permission.id },
                defaults: {
                    permission_id: permission.id,
                    is_active: isActive,
                    user_id: account.id,
                },
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            if (!isCreated) {
                accountPermission.is_active = isActive;
                await accountPermission.save({ transaction: t });
            }

            await t.commit();

            return accountPermission;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to update account permission', error);

            throw new exceptions.InternalServerError('Failed to update account permission', error);
        }
    }
}
