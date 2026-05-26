import { ACTIVE_STATUS_ID, SYSTEM_AUDITS } from '../../constants/index.js';
import UserResource from '../../resources/user-resource.js';
import * as exceptions from '../../exceptions/index.js';

export default class AuthController {
    constructor({ authService, userService, loggerService, accountService, twoFA }) {
        this.authService = authService;
        this.userService = userService;
        this.accountService = accountService;
        this.loggerService = loggerService;
        this.twoFA = twoFA;
    }

    async handleLoginRoute({ req, res }) {
        const date = new Date().toISOString();

        const { user } = req;

        await user.reload({ include: [{ association: 'user_profile' }, { association: 'roles' }, { association: 'addresses' }] });

        if (process.env.APP_ENV === 'production' || process.env.APP_ENV === 'testing') {
            if (!req.body.twofa_secret && !req.body.twofa_code) {
                const twoFADetails = this.authService.setupTwoFactorAuthentication(user);
                return res.json({
                    msg: 'Two-factor authentication is not enabled. Please set up two-factor authentication to login.',
                    has_twofa: !!user.twofa_secret,
                    ...(!user.twofa_secret && { twofa_secret: twoFADetails.twofa_secret, qr_code: twoFADetails.qr_code }),
                });
            }

            if (!user.twofa_secret && req.body.twofa_secret && req.body.twofa_code) {
                const isVerified = await this.authService.verifySetupTwoFactorAuthentication(user, req.body.twofa_secret, req.body.twofa_code);
                if (!isVerified) {
                    throw new exceptions.BadRequest('Invalid two-factor authentication code.');
                }
            }
        }

        const token = this.authService.generateSession(user);

        user.update({
            last_login_at: date,
            status_id: ACTIVE_STATUS_ID,
            updated_at: date,
        });

        const permissions = await this.accountService.getPermissions(user);

        this.loggerService.logSystemAudit(req.user.id, SYSTEM_AUDITS.LOGIN, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({
            user: new UserResource(user),
            permissions: permissions,
            token: token,
        });
    }

    async handleRefreshTokenRoute({ req, res }) {
        const user = this.userService.getUser({ userId: req.user });

        const token = this.authService.generateSession(user);

        return res.json({
            token: token,
        });
    }

    async handleGetProfileRoute({ req, res }) {
        const user = await this.accountService.get({ id: req.auth.user_id, include: ['user_profile', 'roles', 'addresses'] });

        const permissions = await this.accountService.getPermissions(user);

        return res.json({
            user: new UserResource(user),
            permissions: permissions,
        });
    }
}
