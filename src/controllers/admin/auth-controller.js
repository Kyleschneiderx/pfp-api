import { ACTIVE_STATUS_ID, SYSTEM_AUDITS } from '../../constants/index.js';
import UserResource from '../../resources/user-resource.js';

export default class AuthController {
    constructor({ authService, userService, loggerService, accountService }) {
        this.authService = authService;
        this.userService = userService;
        this.accountService = accountService;
        this.loggerService = loggerService;
    }

    async handleLoginRoute({ req, res }) {
        const date = new Date().toISOString();

        const user = await this.userService.getUser({ email: req.body.email, include: ['user_profile', 'roles'] });

        const token = this.authService.generateSession(user);

        await user.update({
            last_login_at: date,
            status_id: ACTIVE_STATUS_ID,
            updated_at: date,
        });

        const [permissions, hasSurvey] = await Promise.all([
            this.accountService.getPermissions(user),
            this.userService.hasUserAnsweredSurvey(user.id),
        ]);

        user.setDataValue('has_answered_survey', hasSurvey);

        this.loggerService.logSystemAudit(req.user.id, SYSTEM_AUDITS.LOGIN);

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
        const user = await this.accountService.get({ id: req.auth.user_id, include: ['user_profile', 'roles'] });

        const permissions = await this.accountService.getPermissions(user);

        return res.json({
            user: new UserResource(user),
            permissions: permissions,
        });
    }
}
