import {
    REPORT_DEFAULT_PAGE,
    REPORT_DEFAULT_ITEMS,
    INACTIVE_STATUS_ID,
    APP_SETUP_ACCOUNT_URL,
    SYSTEM_AUDITS,
    ROLES,
    DEEPLINK_URL_OPTIONS,
} from '../../constants/index.js';
import UserResource from '../../resources/user-resource.js';
import * as exceptions from '../../exceptions/index.js';
import ScheduleResource from '../../resources/schedule-resource.js';
import PfPlanResource from '../../resources/pf-plan-resource.js';
import UserFormAnswerResource from '../../resources/user-form-answer-resource.js';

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
        logger,
        helper,
        userFormAnswersService,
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
        this.logger = logger;
        this.helper = helper;
        this.userFormAnswersService = userFormAnswersService;
    }

    async handleCreateUserRoute({ req, res }) {
        const user = await this.userService.create({
            email: req.body.email,
            name: req.body.name,
            contact_number: req.body.contact_number,
            birthdate: req.body.birthdate,
            description: req.body.description,
            type_id: req.body.type_id,
            status_id: INACTIVE_STATUS_ID,
            photo: req.files?.photo,
            is_pregnant: req.body.is_pregnant,
            trimester: req.body.trimester,
            gender: req.body.gender,
            provider_id: req.auth.user_id,
        });

        this.chatService.createInitialProviderConversation({ userId: user.id }).catch((error) => {
            this.logger.error('Failed to create initial provider conversation.', error);
        });

        this.chatAiService.initiateAiCoach(user.id).catch((error) => {
            this.logger.error('Failed to initiate ai coach.', error);
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.status(201).json(new UserResource(user));
    }

    async handleUpdateUserRoute({ req, res, user }) {
        user = await this.userService.update(user, {
            email: req.body.email,
            name: req.body.name,
            contact_number: req.body.contact_number,
            birthdate: req.body.birthdate,
            description: req.body.description,
            type_id: req.body.type_id,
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

        return res.json(new UserResource(user));
    }

    async handleRemoveUserRoute({ res, user }) {
        await user.destroy();

        this.loggerService.logSystemAudit(user.id, SYSTEM_AUDITS.REMOVE_ACCOUNT, {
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
            type_id: req.query.type_id,
            sort: req.query.sort,
            page: req.query.page ?? REPORT_DEFAULT_PAGE,
            pageItems: req.query.page_items ?? REPORT_DEFAULT_ITEMS,
            provider_id: req.auth.roles.includes(ROLES.ADMIN) ? undefined : req.auth.user_id,
            export: req.query.export === 'true' || req.query.export === '1',
        });

        return res.json(users);
    }

    async handleGetUserRoute({ res, user }) {
        await user.reload({ include: ['user_profile', 'account_type', 'user_type', 'status', 'waitlist', 'user_survey'] });

        return res.json(new UserResource(user));
    }

    async handleRemoveUserPhotoRoute({ res, user }) {
        await this.userService.removeUserPhoto(user.id);

        return res.json({ msg: 'Successfully removed patient photo.' });
    }

    async handleGetUserPfPlanProgressRoute({ req, res, user }) {
        const selectedPlan = await this.pfPlanService.getUserPfPlan(user.id);
        if (!selectedPlan) {
            throw new exceptions.BadRequest('User does not have a selected PF plan.');
        }

        const pfPlan = selectedPlan.pf_plan;

        await pfPlan.reload({
            include: [
                { association: 'status' },
                { association: 'categories', through: { association: 'content_categories' } },
                {
                    association: 'user_pf_plan_progress',
                    required: false,
                    order: [['updated_at', 'DESC']],
                    where: { user_id: req.auth.user_id },
                },
            ],
        });

        pfPlan.user_pf_plan = [selectedPlan];
        pfPlan.start_at = selectedPlan.start_at;

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleGetUserSurveyRoute({ req, res, user }) {
        const surveyAnswers = await this.miscellaneousService.getUserSurveyAnswersHistory(
            user.id,
            req.query.page ? Number(req.query.page) : REPORT_DEFAULT_PAGE,
            req.query.page_items ? Number(req.query.page_items) : REPORT_DEFAULT_ITEMS,
        );

        const data = surveyAnswers.data.map((record) => ({
            ...record,
            pf_plan: record.pf_plan ? new PfPlanResource(record.pf_plan).toJSON() : null,
        }));

        return res.json({
            ...surveyAnswers,
            data,
        });
    }

    async handleGetUserCustomFormsRoute({ req, res, user }) {
        const list = await this.userFormAnswersService.list({
            user_id: user.id,
            ...req.query,
            page: req.query.page ? Number(req.query.page) : REPORT_DEFAULT_PAGE,
            page_items: req.query.page_items ? Number(req.query.page_items) : REPORT_DEFAULT_ITEMS,
        });

        const { data: rows, ...metadata } = list;

        return res.json({ data: UserFormAnswerResource.collection(rows), ...metadata });
    }

    async handleSendUserInviteRoute({ req, res, user }) {
        if (user.password) {
            throw new exceptions.Conflict('User already has a password');
        }

        await user.reload({ include: ['user_profile'] });

        const deepLinkValue = `${APP_SETUP_ACCOUNT_URL}${user.email}`;
        await this.emailService.sendInviteEmail({
            link: this.helper.generateDeepLinkUrl({
                af_dp: deepLinkValue,
                deep_link_value: deepLinkValue,
                ...DEEPLINK_URL_OPTIONS.setup_account,
            }),
            receiver: {
                address: user.email,
                name: user.user_profile.name,
            },
            provider_name: req.auth.user_profile.name,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.SEND_INVITE, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Invite email successfully sent.' });
    }

    async handleCreatePersonalizedPfPlan({ req, res, user }) {
        const providerId = req.auth.roles.includes(ROLES.ADMIN) ? null : req.auth.user_id;

        const pfPlan = await this.pfPlanService.create({
            user_id: user.id,
            name: req.body.name,
            description: req.body.description,
            category_id: req.body.category_id,
            is_custom: req.body.is_custom,
            content: req.body.content,
            status_id: req.body.status_id,
            photo: req?.files?.photo,
            media_url: req.body.media_url,
            media_upload: req?.files?.media_upload,
            reference_pf_plan_id: req.body.reference_pf_plan_id,
            provider_id: providerId,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
        });

        return res.status(201).json(new PfPlanResource(pfPlan));
    }

    async handleUpdatePersonalizedPfPlan({ req, res, user, pfPlan }) {
        pfPlan = await this.pfPlanService.update(pfPlan, {
            user_id: user.id,
            name: req.body.name,
            description: req.body.description,
            category_id: req.body.category_id,
            is_custom: req.body.is_custom,
            content: req.body.content,
            status_id: req.body.status_id,
            photo: req?.files?.photo,
            media_url: req.body.media_url,
            media_upload: req?.files?.media_upload,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
        });

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleGetPersonalizedPfPlan({ res, user }) {
        await user.reload({ include: ['personalized_pf_plan'] });

        const pfPlan = user.personalized_pf_plan;

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleGetUserScheduleRoute({ res, user }) {
        const schedule = await this.scheduleService.getScheduleByUserId(user.id);

        return res.json(new ScheduleResource(schedule));
    }
}
