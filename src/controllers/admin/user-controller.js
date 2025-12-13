import { REPORT_DEFAULT_PAGE, REPORT_DEFAULT_ITEMS, INACTIVE_STATUS_ID, APP_SETUP_ACCOUNT_URL, SYSTEM_AUDITS, ROLES } from '../../constants/index.js';

export default class UserController {
    constructor({
        userService,
        verificationService,
        authService,
        pfPlanService,
        miscellaneousService,
        notificationService,
        emailService,
        loggerService,
        chatAiService,
        chatService,
        scheduleService,
        inviteService,
    }) {
        this.userService = userService;
        this.verificationService = verificationService;
        this.authService = authService;
        this.pfPlanService = pfPlanService;
        this.miscellaneousService = miscellaneousService;
        this.notificationService = notificationService;
        this.emailService = emailService;
        this.loggerService = loggerService;
        this.chatAiService = chatAiService;
        this.chatService = chatService;
        this.scheduleService = scheduleService;
        this.inviteService = inviteService;
    }

    async handleCreateUserRoute({ req, res }) {
        try {
            req.body.is_pregnant = JSON.parse(req.body.is_pregnant);
        } catch (error) {
            /** empty */
        }

        const user = await this.userService.createUserAccount({
            email: req.body.email,
            name: req.body.name,
            contactNumber: req.body.contact_number,
            birthdate: req.body.birthdate,
            description: req.body.description,
            typeId: req.body.type_id,
            statusId: INACTIVE_STATUS_ID,
            photo: req.files?.photo,
            is_pregnant: req.body.is_pregnant,
            trimester: req.body.trimester,
            gender: req.body.gender,
            provider_id: req.auth.user_id,
        });

        this.chatService.createInitialProviderConversation({ userId: user.id });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.status(201).json(user);
    }

    async handleUpdateUserRoute({ req, res }) {
        const user = await this.userService.updateUserAccount({
            userId: req.params.user_id,
            email: req.body.email,
            name: req.body.name,
            contactNumber: req.body.contact_number,
            birthdate: req.body.birthdate,
            description: req.body.description,
            typeId: req.body.type_id,
            photo: req.files?.photo,
            is_pregnant: req.body.is_pregnant,
            trimester: req.body.trimester,
            given_birth_last_six_months: req.body.given_birth_last_six_months,
            months_postpartum: req.body.months_postpartum,
            gender: req.body.gender,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json(user);
    }

    async handleRemoveUserRoute({ req, res }) {
        const user = await this.userService.getUserDetails(req.params.user_id);

        await this.userService.removeUserAccount(req.params.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed patient.' });
    }

    async handleGetUsersRoute({ req, res }) {
        const users = await this.userService.getUsers({
            email: req.query.email,
            userId: req.query.id,
            name: req.query.name,
            search: req.query.search,
            statusId: req.query.status_id,
            sort: req.query.sort,
            page: req.query.page ?? REPORT_DEFAULT_PAGE,
            pageItems: req.query.page_items ?? REPORT_DEFAULT_ITEMS,
            provider_id: req.auth.roles.includes(ROLES.ADMIN) ? undefined : req.auth.user_id,
        });

        return res.json(users);
    }

    async handleGetUserRoute({ req, res }) {
        const user = await this.userService.getUserDetails(req.params.user_id);

        return res.json(user);
    }

    async handleRemoveUserPhotoRoute({ req, res }) {
        await this.userService.removeUserPhoto(req.params.user_id);

        return res.json({ msg: 'Successfully removed patient photo.' });
    }

    async handleGetUserPfPlanProgressRoute({ req, res }) {
        const progress = await this.pfPlanService.getPfPlanProgress(req.selectedPlan, { authenticatedUser: req.auth });

        return res.json(progress);
    }

    async handleGetUserPfPlanProgressStatisticsRoute({ req, res }) {
        return res.json(await this.pfPlanService.getPfPlanProgressStatistics(req.selectedPlan));
    }

    async handleGetUserSurveyRoute({ req, res }) {
        const surveyAnswers = await this.miscellaneousService.getUserSurveyAnswers(req.params.user_id);

        return res.json(surveyAnswers);
    }

    async handleSendUserInviteRoute({ req, res }) {
        const user = req.params.user_id;

        const token = this.authService.generateSession(user);

        await this.emailService.sendInviteEmail({
            link: `${APP_SETUP_ACCOUNT_URL}${token.access}`,
            receiver: {
                address: user.email,
                name: user.user_profile.name,
            },
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.SEND_INVITE, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Invite email successfully sent.' });
    }

    async handleCreatePersonalizedPfPlan({ req, res }) {
        const pfPlan = await this.pfPlanService.createPfPlan({
            userId: req.params.user_id,
            name: req.body.name,
            description: req.body.description,
            categoryId: req.body.category_id,
            isCustom: req.body.is_custom,
            content: req.body.content,
            statusId: req.body.status_id,
            photo: req?.files?.photo,
            dailies: req.body.dailies,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
        });

        return res.status(201).json(pfPlan);
    }

    async handleUpdatePersonalizedPfPlan({ req, res }) {
        const pfPlan = await this.pfPlanService.updatePfPlan({
            id: req.params.pfPlan,
            userId: req.params.user_id,
            name: req.body.name,
            description: req.body.description,
            categoryId: req.body.category_id,
            isCustom: req.body.is_custom,
            content: req.body.content,
            statusId: req.body.status_id,
            photo: req?.files?.photo,
            dailies: req.body.dailies,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
        });

        return res.json(pfPlan);
    }

    async handleGetPersonalizedPfPlan({ req, res }) {
        const pfPlan = await this.pfPlanService.getPfPlanByUserId(req.params.user_id);

        return res.json(pfPlan);
    }

    async handleGetUserScheduleRoute({ req, res }) {
        const schedule = await this.scheduleService.getScheduleByUserId(req.params.user_id);

        return res.json(schedule);
    }
}
