import { ADMIN_ACCOUNT_TYPE_ID, SYSTEM_AUDITS } from '../../constants/index.js';
import UserResource from '../../resources/user-resource.js';

export default class AccountController {
    constructor({ accountService, loggerService }) {
        this.accountService = accountService;
        this.loggerService = loggerService;
    }

    async handleCreateAccountRoute({ req, res }) {
        const account = await this.accountService.create({
            ...req.body,
            ...req.files,
        });

        // this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_EXERCISE);

        return res.status(201).json(new UserResource(account));
    }

    async handleGetAccountsRoute({ req, res }) {
        const list = await this.accountService.list({
            ...req.query,
            include: ['user_profile', 'roles'],
            account_type_id: ADMIN_ACCOUNT_TYPE_ID,
        });

        const { data, ...metadata } = list;

        return res.json({
            data: UserResource.collection(data),
            ...metadata,
        });
    }

    async handleGetAccountRoute({ res, user }) {
        await user.reload({ include: { association: 'user_profile' } });

        return res.json(new UserResource(user));
    }

    async handleRemoveAccountRoute({ req, res, user }) {
        await user.destroy();

        // this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_EXERCISE);

        return res.json({ msg: 'Successfully removed account.' });
    }

    async handleUpdateAccountRoute({ req, res, user }) {
        try {
            req.body.license = JSON.parse(req.body.license);
        } catch (e) {
            /** empty */
        }

        user = await this.accountService.update(user, {
            ...req.body,
            ...req.files,
        });

        // this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_EXERCISE);

        return res.json(new UserResource(user));
    }

    async handleChangePasswordRoute({ req, res, user }) {
        user = await this.accountService.changePassword(user, req.body.password);

        // this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_EXERCISE);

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
}
