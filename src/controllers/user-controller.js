import * as dateFnsUtc from '@date-fns/utc';
import {
    REPORT_DEFAULT_PAGE,
    REPORT_DEFAULT_ITEMS,
    ACTIVE_STATUS_ID,
    INACTIVE_STATUS_ID,
    APP_SETUP_ACCOUNT_URL,
    SYSTEM_AUDITS,
} from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';
import PfPlanResource from '../resources/pf-plan-resource.js';
import UserPromoCodeResource from '../resources/user-promo-code-resource.js';
import PfPlanDailyResource from '../resources/pf-plan-daily-resource.js';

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
        promoCodeService,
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
        this.promoCodeService = promoCodeService;
    }

    async handleUserSignupRoute({ req, res }) {
        const createUserPayload = {
            email: req.body.email,
            password: req.body.password,
            name: req.body.name,
            contactNumber: req.body.contact_number,
            birthdate: req.body.birthdate,
            googleId: req.body.google_id,
            appleId: req.body.apple_id,
            photo: req.files?.photo,
            statusId: ACTIVE_STATUS_ID,
            is_pregnant: req.body.is_pregnant,
            trimester: req.body.trimester,
            gender: req.body.gender,
            inviter_id: req.body.inviter_id,
            verified_at: null,
        };

        if (req.body.google_id !== undefined || req.body.apple_id !== undefined) {
            createUserPayload.verified_at = new dateFnsUtc.UTCDate();
        }

        const user = await this.userService.createUserAccount(createUserPayload);

        this.chatService.createInitialProviderConversation({ userId: user.id });

        if (req.body.device_token !== undefined) {
            await this.notificationService.addUserDeviceToken(user.id, req.body.device_token);
        }

        const token = this.authService.generateSession(user);

        await this.userService.updateUserLastLogin(user.id);

        this.loggerService.logSystemAudit(user.id, SYSTEM_AUDITS.REGISTER, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        this.emailService.sendWelcomeEmail({
            receiver: {
                address: user.email,
                name: user.dataValues.user_profile.name,
            },
        });

        const firebaseToken = await this.authService.generateFirebaseCustomAuthToken(user.id);

        token.firestore = firebaseToken;

        return res.status(201).json({
            user: user,
            token: token,
        });
    }

    async handleCreateUserRoute({ req, res }) {
        const user = await this.userService.createUserAccount({
            email: req.body.email,
            name: req.body.name,
            contactNumber: req.body.contact_number,
            birthdate: req.body.birthdate,
            description: req.body.description,
            typeId: req.body.type_id,
            statusId: INACTIVE_STATUS_ID,
            photo: req.files?.photo,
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
            name: req.body.name,
            contactNumber: req.body.contact_number,
            birthdate: req.body.birthdate,
            description: req.body.description,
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

    async handleVerifyEmailExist({ req, res }) {
        return res.status(204).send();
    }

    async handleChangePasswordRoute({ req, res }) {
        const user = await this.userService.getUserDetails(req.params.user_id);

        await this.userService.resetUserPassword(req.params.user_id, req.body.password);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CHANGE_PASSWORD, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Password successfully changed.' });
    }

    async handleUploadUserPhotoRoute({ req, res }) {
        const user = await this.userService.updateUserAccount({
            userId: req.params.user_id,
            photo: req.files?.photo,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ photo: user.user_profile.photo });
    }

    async handleGetUserSummaryRoute({ req, res }) {
        return res.json(
            await this.userService.getUserSummary({
                period: req.query.period,
                dateFrom: req.query.date_from,
                dateTo: req.query.date_to,
            }),
        );
    }

    async handleGetUserPfPlanProgressRoute({ req, res }) {
        const selectedPlan = await this.pfPlanService.getUserPfPlan(req.auth.user_id);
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
                {
                    association: 'user_favorite_pf_plans',
                    where: {
                        user_id: req.auth.user_id,
                    },
                    required: false,
                },
                {
                    association: 'pf_plan_dailies',
                    include: [
                        {
                            association: 'pf_plan_daily_contents',
                            include: [
                                { association: 'exercise' },
                                { association: 'education' },
                                { association: 'user_pf_plan_daily_progress', where: { user_id: req.auth.user_id }, required: false },
                            ],
                            separate: true,
                            order: [['arrangement', 'ASC']],
                        },
                        { association: 'user_pf_plan_progress', where: { user_id: req.auth.user_id, pf_plan_id: pfPlan.id }, required: false },
                    ],
                    separate: true,
                    order: [['day', 'ASC']],
                },
            ],
        });

        pfPlan.user_pf_plan = [selectedPlan];
        pfPlan.start_at = selectedPlan.start_at;
        pfPlan.content = undefined;

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleGetUserPfPlanProgressDailiesRoute({ req, res }) {
        const selectedPlan = await this.pfPlanService.getUserPfPlan(req.auth.user_id);
        if (!selectedPlan) {
            throw new exceptions.BadRequest('User does not have a selected PF plan.');
        }

        let pfPlan = selectedPlan.pf_plan;

        pfPlan = await this.pfPlanService.getUserPfPlanDailies(selectedPlan.user_id, pfPlan);

        pfPlan.user_pf_plan = [selectedPlan];
        pfPlan.start_at = selectedPlan.start_at;
        pfPlan.content = undefined;

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleGetUserPfPlanProgressDailiesContentsRoute({ req, res }) {
        const selectedPlan = await this.pfPlanService.getUserPfPlan(req.auth.user_id);
        if (!selectedPlan) {
            throw new exceptions.BadRequest('User does not have a selected PF plan.');
        }

        const pfPlan = selectedPlan.pf_plan;

        const day = await this.pfPlanService.getUserPfPlanDailiesContents(selectedPlan.user_id, pfPlan, req.params.pfPlanDaily);

        return res.json(new PfPlanDailyResource(day));
    }

    async handleGetUserPfPlanProgressRouteDeprecated({ req, res }) {
        const progress = await this.pfPlanService.getPfPlanProgress(req.selectedPlan, { authenticatedUser: req.auth });

        return res.json(progress);
    }

    async handleGetUserPfPlanProgressStatisticsRoute({ req, res }) {
        return res.json(await this.pfPlanService.getPfPlanProgressStatistics(req.selectedPlan));
    }

    async handleUpdateUserSurveyRoute({ req, res }) {
        const user = await this.userService.getUserDetails(req.params.user_id);

        await this.miscellaneousService.updateUserSurveyAnswer(req.params.user_id, req.body.answers);

        this.chatAiService.initiateAiCoach(req.params.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.SUBMIT_SURVEY, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Survey successfully submitted' });
    }

    async handleGetUserSurveyRoute({ req, res }) {
        const surveyScore = await this.miscellaneousService.getUserSurveyScore(req.auth.user_id);

        return res.json(surveyScore);
    }

    async handleVerifySsoExist({ req, res }) {
        return res.status(204).send();
    }

    async handleRemoveUserSubscriptionRoute({ req, res }) {
        if (!(await this.userService.isUserPremium(req.params.user_id))) {
            throw new exceptions.Forbidden('You cannot access this content.');
        }

        const user = await this.userService.getUserDetails(req.params.user_id);

        await this.userService.removeUserSubscription(req.params.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_SUBSCRIPTION, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Subscription successfully removed' });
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

    async handleSetupPasswordRoute({ req, res }) {
        const user = await this.userService.getUser({
            userId: req.auth.user_id,
            include: ['user_profile'],
        });

        await this.userService.resetUserPassword(req.auth.user_id, req.body.password);

        if (req.body.device_token !== undefined) {
            await this.notificationService.addUserDeviceToken(req.auth.user_id, req.body.device_token);
        }

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.SETUP_PASSWORD, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        await this.userService.updateUserLastLogin(user.id);

        delete user.dataValues.password;

        delete user.dataValues.google_id;

        delete user.dataValues.apple_id;

        delete user.dataValues.password;

        return res.json({ msg: 'Password successfully set.', user: user });
    }

    async handleVerifyUserType({ req, res }) {
        const user = await this.userService.getUser({
            userId: req.auth.user_id,
        });

        return res.json({ type_id: user.type_id });
    }

    async handleRemoveUserViaAppRoute({ req, res }) {
        const user = await this.userService.getUserDetails(req.auth.user_id);

        await this.userService.removeUserAccountViaApp(req.auth.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed account.' });
    }

    async handleVerifySubscription({ req, res }) {
        const subscription = await this.miscellaneousService.getPaymentByUserId(req.auth.user_id);

        return res.json(subscription);
    }

    async handleSendOtpRoute({ req, res }) {
        const user = await this.userService.getUser({
            userId: req.auth.user_id,
        });

        const verificationCode = await this.verificationService.sendOtp(user.email);

        return res.status(200).json({
            msg: 'Successfully sent OTP to your email. Check your OTP to proceed with your action.',
            ...(process.env.APP_ENV !== 'production' && { code: verificationCode.code }),
        });
    }

    async handleVerifyOtp({ req, res }) {
        await this.userService.updateUserVerifiedTime(req.auth.user_id);

        const user = await this.userService.getUserDetails(req.auth.user_id);

        return res.json(user);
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

    async handleGetPfPlanRecommended({ req, res }) {
        const recommendedPfPlan = await this.userService.getUserRecommendedPfPlan(req.params.user_id);
        if (!recommendedPfPlan) {
            throw new exceptions.NotFound('No Recommended PF plan found.');
        }

        const pfPlan = await this.pfPlanService.getPfPlanDetails(recommendedPfPlan?.pf_plan_id, {
            authenticatedUser: req.auth,
        });

        return res.json(pfPlan);
    }

    async handleGetUserScheduleRoute({ req, res }) {
        const schedule = await this.scheduleService.getScheduleByUserId(req.params.user_id);

        return res.json(schedule);
    }

    async handleLinkStripeRoute({ req, res }) {
        const user = await this.userService.linkStripe(req.params.user_id, req.body.stripe_id);

        return res.json(user);
    }

    async handleGetUserDiscoveryCallRoute({ req, res }) {
        const discoveryCall = await this.inviteService.getUserDiscoveryCall(req.params.user_id);

        return res.json(discoveryCall);
    }

    async handleGetUserVisitDiscountRoute({ req, res }) {
        const list = await this.promoCodeService.listVouchers({
            ...req.query,
            user_id: req.auth.user_id,
            include: ['promo_code'],
        });

        const { data, ...metadata } = list;

        return res.json({ data: UserPromoCodeResource.collection(data), ...metadata });
    }
}
