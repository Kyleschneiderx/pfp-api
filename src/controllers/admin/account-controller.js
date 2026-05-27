import { ADMIN_ACCOUNT_TYPE_ID, ROLES, SYSTEM_AUDITS } from '../../constants/index.js';
import UserAddressResource from '../../resources/user-address-resource.js';
import UserResource from '../../resources/user-resource.js';

export default class AccountController {
    constructor({ accountService, loggerService, scheduleService, helper }) {
        this.accountService = accountService;
        this.scheduleService = scheduleService;
        this.loggerService = loggerService;
        this.helper = helper;
    }

    logUpdateAudit(actorUserId, user) {
        if (this.helper.hasRole(user, ROLES.ADMIN)) {
            this.loggerService.logSystemAudit(actorUserId, SYSTEM_AUDITS.UPDATE_ADMIN, {
                resource_id: user.id,
                resource_type: user.constructor.getTableName(),
            });
        } else if (this.helper.hasRole(user, ROLES.PROVIDER)) {
            this.loggerService.logSystemAudit(actorUserId, SYSTEM_AUDITS.UPDATE_PROVIDER, {
                resource_id: user.id,
                resource_type: user.constructor.getTableName(),
            });
        }
    }

    logRemoveAudit(actorUserId, user) {
        if (this.helper.hasRole(user, ROLES.ADMIN)) {
            this.loggerService.logSystemAudit(actorUserId, SYSTEM_AUDITS.REMOVE_ADMIN, {
                resource_id: user.id,
                resource_type: user.constructor.getTableName(),
            });
        } else if (this.helper.hasRole(user, ROLES.PROVIDER)) {
            this.loggerService.logSystemAudit(actorUserId, SYSTEM_AUDITS.REMOVE_PROVIDER, {
                resource_id: user.id,
                resource_type: user.constructor.getTableName(),
            });
        }
    }

    async handleCreateAccountRoute({ req, res }) {
        const account = await this.accountService.create({
            ...req.body,
            ...req.files,
        });

        if (req.body.role_id === ROLES.PROVIDER) {
            account.provider_id = account.id;
            await account.save();
        }

        if (req.body.role_id === ROLES.ADMIN) {
            this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_ADMIN, {
                resource_id: account.id,
                resource_type: account.constructor.getTableName(),
            });
        } else if (req.body.role_id === ROLES.PROVIDER) {
            this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_PROVIDER, {
                resource_id: account.id,
                resource_type: account.constructor.getTableName(),
            });
        }

        return res.status(201).json(new UserResource(account));
    }

    async handleGetAccountsRoute({ req, res }) {
        const list = await this.accountService.list({
            ...req.query,
            include: ['user_profile', 'roles', 'addresses'],
            account_type_id: ADMIN_ACCOUNT_TYPE_ID,
        });

        const { data, ...metadata } = list;

        return res.json({
            data: UserResource.collection(data),
            ...metadata,
        });
    }

    async handleGetAccountRoute({ res, user }) {
        await user.reload({ include: [{ association: 'user_profile' }, { association: 'roles' }, { association: 'addresses' }] });

        return res.json(new UserResource(user));
    }

    async handleGetAccountAddressesRoute({ res, user }) {
        const addresses = await this.accountService.getAddresses(user);

        return res.json({ data: UserAddressResource.collection(addresses) });
    }

    async handleUpdateAccountAddressesRoute({ req, res, user }) {
        const addresses = await this.accountService.updateAddresses(user, req.body.addresses);

        await user.reload({ include: [{ association: 'roles' }] });
        this.logUpdateAudit(req.auth.user_id, user);

        return res.json({ data: UserAddressResource.collection(addresses) });
    }


    async handleCreateAccountAddressRoute({ req, res, user }) {
        const address = await this.accountService.createAddress(user, req.body);

        await user.reload({ include: [{ association: 'roles' }] });
        this.logUpdateAudit(req.auth.user_id, user);

        return res.status(201).json(new UserAddressResource(address));
    }

    async handleUpdateAccountAddressRoute({ req, res, user, address }) {
        const updated = await this.accountService.updateAddress(user, address, req.body);

        await user.reload({ include: [{ association: 'roles' }] });
        this.logUpdateAudit(req.auth.user_id, user);

        return res.json(new UserAddressResource(updated));
    }

    async handleDeleteAccountAddressRoute({ req, res, user, address }) {
        await this.accountService.deleteAddress(user, address);

        await user.reload({ include: [{ association: 'roles' }] });
        this.logUpdateAudit(req.auth.user_id, user);

        return res.json({ msg: 'Address removed.' });
    }
    async handleGetAccountSettingsRoute({ res, user }) {
        const settings = await this.accountService.getSettings(user);

        return res.json({ data: settings });
    }

    async handleUpdateAccountSettingsRoute({ req, res, user }) {
        const settings = await this.accountService.updateSettings(user, req.body.settings);

        await user.reload({ include: [{ association: 'roles' }] });
        this.logUpdateAudit(req.auth.user_id, user);

        return res.json({ data: settings });
    }

    async handleRemoveAccountRoute({ req, res, user }) {
        await user.reload({ include: [{ association: 'roles' }] });

        await user.destroy();

        this.logRemoveAudit(req.auth.user_id, user);

        return res.json({ msg: 'Successfully removed account.' });
    }

    async handleUpdateAccountRoute({ req, res, user }) {
        try {
            req.body.license = JSON.parse(req.body.license);
        } catch {
            /** empty */
        }

        await user.reload({ include: [{ association: 'user_profile' }, { association: 'roles' }] });

        const { roles } = user;
        const hadProviderRole = roles?.[0]?.role_id === ROLES.PROVIDER;

        user = await this.accountService.update(user, {
            ...req.body,
            ...req.files,
        });

        if (req.body.role_id === ROLES.PROVIDER && !hadProviderRole) {
            user.provider_id = user.id;
            await user.save();
        }

        this.logUpdateAudit(req.auth.user_id, user);

        return res.json(new UserResource(user));
    }

    async handleChangePasswordRoute({ req, res, user }) {
        user = await this.accountService.changePassword(user, req.body.password);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CHANGE_PASSWORD_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json(new UserResource(user));
    }

    async handleGetAccountPermissionsRoute({ res, user }) {
        const permissions = await this.accountService.getPermissions(user);

        return res.json({ data: permissions });
    }

    async handleUpdateAccountPermissionRoute({ req, res, user, permission }) {
        permission = await this.accountService.updatePermission(user, permission, req.body.is_active);

        return res.json(permission);
    }

    async handleResetTwoFactorAuthenticationRoute({ req, res, user }) {
        await this.accountService.resetTwoFactorAuthentication(user);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CHANGE_PASSWORD_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Two-factor authentication successfully reset.' });
    }

    async handleGetAccountScheduleRoute({ res, user }) {
        const schedule = await this.scheduleService.getScheduleByUserId(user.id);

        return res.json(schedule);
    }
}
