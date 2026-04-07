import { ACTIVE_STATUS_ID, APP_OPEN_URL, SYSTEM_AUDITS } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';
import PfPlanResource from '../resources/pf-plan-resource.js';
import UserPromoCodeResource from '../resources/user-promo-code-resource.js';
import PfPlanDailyResource from '../resources/pf-plan-daily-resource.js';
import UserResource from '../resources/user-resource.js';
import UserProfileResource from '../resources/user-profile-resource.js';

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
        logger,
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
        this.logger = logger;
    }

    async handleUserSignupRoute({ req, res }) {
        const now = new Date().toISOString();
        const createUserPayload = {
            email: req.body.email,
            password: req.body.password,
            name: req.body.name,
            contact_number: req.body.contact_number,
            birthdate: req.body.birthdate,
            google_id: req.body.google_id,
            apple_id: req.body.apple_id,
            photo: req.files?.photo,
            status_id: ACTIVE_STATUS_ID,
            is_pregnant: req.body.is_pregnant,
            trimester: req.body.trimester,
            gender: req.body.gender,
            inviter_id: req.body.inviter_id,
            verified_at: null,
            last_login_at: now,
            category_id: req.body.category_id,
        };

        if (req.body.google_id !== undefined || req.body.apple_id !== undefined) {
            createUserPayload.verified_at = now;
        }

        const user = await this.userService.create(createUserPayload);

        this.chatService.createInitialProviderConversation({ userId: user.id }).catch((error) => {
            this.logger.error('Failed to create initial provider conversation.', error);
        });

        this.chatAiService.initiateAiCoach(user.id).catch((error) => {
            this.logger.error('Failed to initiate ai coach.', error);
        });

        if (req.body.device_token !== undefined) {
            await this.notificationService.addUserDeviceToken(user.id, req.body.device_token);
        }

        const token = this.authService.generateSession(user);

        this.loggerService.logSystemAudit(user.id, SYSTEM_AUDITS.REGISTER, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        this.emailService.sendWelcomeEmail({
            link: `${APP_OPEN_URL}`,
            receiver: {
                address: user.email,
                name: user.dataValues.user_profile.name,
            },
        });

        return res.status(201).json({
            user: new UserResource(user),
            token: token,
        });
    }

    async handleUpdateUserRoute({ req, res, user }) {
        user = await this.userService.update(user, {
            name: req.body.name,
            contact_number: req.body.contact_number,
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

        return res.json(new UserResource(user));
    }

    async handleGetUserRoute({ res, user }) {
        await user.reload({ include: ['user_profile', 'account_type', 'user_type', 'status', 'waitlist', 'user_survey'] });

        return res.json(new UserResource(user));
    }

    async handleVerifyEmailExist({ res }) {
        return res.status(204).send();
    }

    async handleChangePasswordRoute({ req, res, user }) {
        await this.userService.resetUserPassword(user.id, req.body.password);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CHANGE_PASSWORD, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Password successfully changed.' });
    }

    async handleUploadUserPhotoRoute({ req, res, user }) {
        user = await this.userService.update(user, {
            photo: req.files?.photo,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        const userProfile = new UserProfileResource(user.user_profile).toJSON();

        return res.json({ photo: userProfile.photo });
    }

    async handleGetUserPfPlanProgressRoute({ req, res, user }) {
        const selectedPlan = await this.pfPlanService.getUserPfPlan(user.id);
        if (!selectedPlan) {
            throw new exceptions.BadRequest('User does not have a selected PF plan.');
        }

        const pfPlan = selectedPlan.pf_plan;

        const include = req.query.include ? req.query.include.split(',') : [];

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
                ...(include.includes('pf_plan_dailies') || req.query.include === undefined
                    ? [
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
                                  {
                                      association: 'custom_forms',
                                  },
                                  { association: 'user_form_answers', where: { user_id: req.auth.user_id }, required: false },
                                  {
                                      association: 'user_pf_plan_progress',
                                      where: { user_id: req.auth.user_id, pf_plan_id: pfPlan.id },
                                      required: false,
                                  },
                                  {
                                      association: 'user_survey_question_answers',
                                      where: { user_pf_plan_id: selectedPlan.id, user_id: req.auth.user_id },
                                      required: false,
                                  },
                              ],
                              separate: true,
                              order: [['day', 'ASC']],
                          },
                      ]
                    : []),
            ],
        });

        pfPlan.user_pf_plan = [selectedPlan];
        pfPlan.start_at = selectedPlan.start_at;
        pfPlan.content = undefined;

        pfPlan.pf_plan_dailies?.forEach((daily) => {
            const survey = daily.user_survey_question_answers;
            if (survey?.encrypt_meta?.answers) survey.decryptData();
        });

        return res.json(new PfPlanResource(pfPlan, req));
    }

    async handleGetUserPfPlanProgressDailiesRoute({ res, user }) {
        const selectedPlan = await this.pfPlanService.getUserPfPlan(user.id);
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

    async handleGetUserPfPlanProgressDailiesContentsRoute({ req, res, user }) {
        const selectedPlan = await this.pfPlanService.getUserPfPlan(user.id);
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

    async handleUpdateUserSurveyRoute({ req, res, user }) {
        await user.reload({ include: ['user_survey'] });

        await this.miscellaneousService.updateUserSurveyAnswer(user.id, req.body.answers, req.body.pf_plan_id, req.body.day);

        this.loggerService.logSystemAudit(user.id, SYSTEM_AUDITS.SUBMIT_SURVEY, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Survey successfully submitted' });
    }

    async handleGetUserSurveyRoute({ res, user }) {
        const surveyScore = await this.miscellaneousService.getUserSurveyScore(user.id);

        return res.json(surveyScore);
    }

    async handleVerifySsoExist({ res }) {
        return res.status(204).send();
    }

    async handleRemoveUserSubscriptionRoute({ req, res }) {
        if (!(await this.userService.isUserPremium(req.params.user_id))) {
            throw new exceptions.Forbidden('You cannot access this content.');
        }

        const user = await this.userService.getUser({ userId: req.params.user_id });

        await this.userService.removeUserSubscription(req.params.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_SUBSCRIPTION, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Subscription successfully removed' });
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

        if (req.body.category_id) {
            user.save(user.id, {
                metadata: {
                    ...user.metadata,
                    category_id: req.body.category_id,
                },
            }).catch((error) => {
                this.logger.error('Failed to update user metadata.', error);
            });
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

    async handleVerifyUserType({ res, user }) {
        return res.json({ type_id: user.type_id });
    }

    async handleRemoveUserViaAppRoute({ req, res }) {
        const user = await this.userService.getUser({ userId: req.auth.user_id });

        await this.userService.removeUserAccountViaApp(req.auth.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_ACCOUNT, {
            resource_id: user.id,
            resource_type: user.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed account.' });
    }

    async handleVerifySubscription({ res, user }) {
        const subscription = await this.miscellaneousService.getPaymentByUserId(user.id);

        return res.json(subscription);
    }

    async handleSendOtpRoute({ res, user }) {
        const verificationCode = await this.verificationService.sendOtp(user.email);

        return res.status(200).json({
            msg: 'Successfully sent OTP to your email. Check your OTP to proceed with your action.',
            ...(process.env.APP_ENV !== 'production' && { code: verificationCode.code }),
        });
    }

    async handleVerifyOtp({ res, user }) {
        await this.userService.updateUserVerifiedTime(user.id);

        return res.json(new UserResource(user));
    }

    async handleGetPfPlanRecommended({ res, user }) {
        const recommendedPfPlan = await this.pfPlanService.getUserRecommendedPfPlan(user.id);
        if (!recommendedPfPlan) {
            throw new exceptions.NotFound('No Recommended PF plan found.');
        }

        return res.json(new PfPlanResource(recommendedPfPlan));
    }

    async handleGetUserDiscoveryCallRoute({ res, user }) {
        const discoveryCall = await this.inviteService.getUserDiscoveryCall(user.id);

        return res.json(discoveryCall);
    }

    async handleGetUserVisitDiscountRoute({ req, res, user }) {
        const list = await this.promoCodeService.listVouchers({
            ...req.query,
            user_id: user.id,
            include: ['promo_code'],
        });

        const { data, ...metadata } = list;

        return res.json({ data: UserPromoCodeResource.collection(data), ...metadata });
    }
}
