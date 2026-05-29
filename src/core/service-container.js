import createLogger from '../common/logger/index.js';
import sequelize from '../common/database/sequelize.js';
import firebase from '../common/firebase/index.js';
import appleAppStore, { appleAppStoreServerLib } from '../common/apple-app-store/index.js';
import googleAuthClient, { googleApis } from '../common/googleapis/index.js';
import s3Client, { s3, s3PreSigner } from '../common/aws-s3/index.js';
import revenuecat from '../common/revenuecat/index.js';
import facebookPixel from '../common/facebook-business/index.js';
import { openAiChat } from '../common/open-router/index.js';
import * as controllers from '../controllers/index.js';
import * as services from '../services/index.js';
import * as utils from '../utils/index.js';
import repositories from '../database/repositories/index.js';
import configSmtp from '../configs/smtp.js';
import twilio from '../common/twilio/index.js';
import stripe from '../common/stripe/index.js';
import awsStorage from '../common/aws-storage/index.js';
import openai from '../common/openai/index.js';
import luma from '../common/luma/index.js';
import sendgrid from '../common/sendgrid/index.js';
import chime from '../common/aws-chime/index.js';
import chimePipelines from '../common/aws-chime-pipelines/index.js';
import awsLambda from '../common/aws-lambda/index.js';
import googleCalendar from '../common/google-calendar/index.js';
import { setSendgridMarketingListSyncDelegate } from '../utils/sendgrid-user-sync-bridge.js';
import { USER_ACCOUNT_TYPE_ID } from '../constants/index.js';

export default async () => {
    const logger = createLogger();

    const fireStore = firebase.firestore();

    const database = sequelize;

    const resourceResolver = new utils.ResourceResolver({ logger: logger, database: database });

    const keyManager = await database.models.EncryptKeys.attachKeyManager();

    const serviceContainer = {
        database: sequelize,
        repositories: repositories(fireStore),
        logger: logger,
        apiLogger: createLogger({ type: 'api', console: false }),
        jwt: utils.Jwt,
        password: utils.Password,
        file: utils.File,
        ssoAuthentication: firebase.auth(),
        pushNotification: firebase.messaging(),
        fireStore: fireStore,
        inAppPurchase: new utils.InAppPurchase({
            logger: logger,
            apple: {
                appleAppStoreClient: appleAppStore,
                appleAppStoreServerLib: appleAppStoreServerLib,
            },
            google: {
                googleAuthClient: googleAuthClient,
                googleApis: googleApis,
            },
        }),
        smtp: new utils.Smtp(
            {
                [process.env.SMTP_TYPE]: configSmtp[process.env.SMTP_TYPE],
            },
            { logger: logger },
        ),
        storage: new utils.Storage({ driver: s3Client, logger: logger, file: utils.File, s3: s3, s3PreSigner: s3PreSigner }),
        helper: utils.Helper,
        scheduler: new utils.Scheduler({ logger: logger }),
        revenuecat: revenuecat,
        facebookPixel: facebookPixel,
        openAiChat: openAiChat,
        keyManager: keyManager,
        twilio: twilio,
        stripe: stripe,
        awsStorage: awsStorage,
        openai: openai,
        queryBuilder: utils.QueryBuilder,
        customFilter: utils.CustomFilter,
        resourceResolver: resourceResolver,
        routeResolver: utils.RouteResolver.init({ resourceResolver: resourceResolver }),
        twoFA: utils.TwoFA,
        luma: luma,
        sendgrid: sendgrid,
        chime: chime,
        chimePipelines: chimePipelines,
        awsLambda: awsLambda,
        googleCalendar: googleCalendar,
    };

    Object.assign(serviceContainer, {
        selectionService: new services.SelectionService({
            database: serviceContainer.database,
            logger: serviceContainer.logger,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        loggerService: new services.LoggerService({ logger: serviceContainer.logger, database: serviceContainer.database }),
        emailService: new services.EmailService({
            logger: serviceContainer.logger,
            smtp: serviceContainer.smtp,
            file: serviceContainer.file,
            helper: serviceContainer.helper,
            facebookPixel: serviceContainer.facebookPixel,
        }),
        notificationService: new services.NotificationService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            pushNotification: serviceContainer.pushNotification,
        }),
        chatAiService: new services.ChatAiService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            fireStore: serviceContainer.fireStore,
            openAiChat: serviceContainer.openAiChat,
            helper: serviceContainer.helper,
            repositories: serviceContainer.repositories,
            keyManager: serviceContainer.keyManager,
        }),
        chatService: new services.ChatService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            repositories: serviceContainer.repositories,
            helper: serviceContainer.helper,
            keyManager: serviceContainer.keyManager,
        }),
        settingsService: new services.SettingsService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
        }),
        inviteService: new services.InviteService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            stripe: serviceContainer.stripe,
        }),
        mailingListService: new services.MailingListService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            sendgrid: serviceContainer.sendgrid,
        }),
    });

    Object.assign(serviceContainer, {
        userService: new services.UserService({
            database: serviceContainer.database,
            logger: serviceContainer.logger,
            password: serviceContainer.password,
            storage: serviceContainer.storage,
            file: serviceContainer.file,
            helper: serviceContainer.helper,
            notificationService: serviceContainer.notificationService,
            inAppPurchase: serviceContainer.inAppPurchase,
            facebookPixel: serviceContainer.facebookPixel,
            queryBuilder: serviceContainer.queryBuilder,
            stripe: serviceContainer.stripe,
            awsStorage: serviceContainer.awsStorage,
            mailingListService: serviceContainer.mailingListService,
        }),
        authService: new services.AuthService({
            database: serviceContainer.database,
            logger: serviceContainer.logger,
            jwt: serviceContainer.jwt,
            password: serviceContainer.password,
            userService: serviceContainer.userService,
            ssoAuthentication: serviceContainer.ssoAuthentication,
            twoFA: serviceContainer.twoFA,
            keyManager: serviceContainer.keyManager,
        }),
        verificationService: new services.VerificationService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            smtp: serviceContainer.smtp,
            jwt: serviceContainer.jwt,
            file: serviceContainer.file,
            emailService: serviceContainer.emailService,
        }),
        exerciseService: new services.ExerciseService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            storage: serviceContainer.storage,
            helper: serviceContainer.helper,
            file: serviceContainer.file,
            queryBuilder: serviceContainer.queryBuilder,
            customFilter: serviceContainer.customFilter,
        }),
        workoutService: new services.WorkoutService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            storage: serviceContainer.storage,
            notificationService: serviceContainer.notificationService,
            file: serviceContainer.file,
            queryBuilder: serviceContainer.queryBuilder,
            customFilter: serviceContainer.customFilter,
        }),
        pfPlanService: new services.PfPlanService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            storage: serviceContainer.storage,
            notificationService: serviceContainer.notificationService,
            file: serviceContainer.file,
            queryBuilder: serviceContainer.queryBuilder,
            awsStorage: serviceContainer.awsStorage,
            customFilter: serviceContainer.customFilter,
        }),
        educationService: new services.EducationService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            storage: serviceContainer.storage,
            notificationService: serviceContainer.notificationService,
            file: serviceContainer.file,
            queryBuilder: serviceContainer.queryBuilder,
            customFilter: serviceContainer.customFilter,
        }),
        miscellaneousService: new services.MiscellaneousService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            inAppPurchase: serviceContainer.inAppPurchase,
            revenuecat: serviceContainer.revenuecat,
            facebookPixel: serviceContainer.facebookPixel,
            helper: serviceContainer.helper,
            chatAiService: serviceContainer.chatAiService,
            stripe: serviceContainer.stripe,
            keyManager: serviceContainer.keyManager,
            emailService: serviceContainer.emailService,
            mailingListService: serviceContainer.mailingListService,
        }),
        statsService: new services.StatsService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            fireStore: serviceContainer.fireStore,
        }),
        scheduleService: new services.ScheduleService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
        }),
        meetingService: new services.MeetingService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            keyManager: serviceContainer.keyManager,
            twilio: serviceContainer.twilio,
            chime: serviceContainer.chime,
            chimePipelines: serviceContainer.chimePipelines,
            awsLambda: serviceContainer.awsLambda,
            awsStorage: serviceContainer.awsStorage,
            openai: serviceContainer.openai,
            stripe: serviceContainer.stripe,
            openAiChat: serviceContainer.openAiChat,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        paymentService: new services.PaymentService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            stripe: serviceContainer.stripe,
        }),
        providerConnectService: new services.ProviderConnectService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            stripe: serviceContainer.stripe,
        }),
        accountService: new services.AccountService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            password: serviceContainer.password,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        practiceService: new services.PracticeService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        promoCodeService: new services.PromoCodeService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            helper: serviceContainer.helper,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        eventService: new services.EventService({
            logger: serviceContainer.logger,
            luma: serviceContainer.luma,
        }),
        bladderDiaryService: new services.BladderDiaryService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            keyManager: serviceContainer.keyManager,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        bowelDiaryService: new services.BowelDiaryService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            keyManager: serviceContainer.keyManager,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        userToolsService: new services.UserToolsService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
        }),
        userFormAnswersService: new services.UserFormAnswersService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            keyManager: serviceContainer.keyManager,
            queryBuilder: serviceContainer.queryBuilder,
        }),
        customFormService: new services.CustomFormService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            queryBuilder: serviceContainer.queryBuilder,
            helper: serviceContainer.helper,
            customFilter: serviceContainer.customFilter,
        }),
        calendarConnectionService: new services.CalendarConnectionService({
            logger: serviceContainer.logger,
            database: serviceContainer.database,
            keyManager: serviceContainer.keyManager,
            googleCalendar: serviceContainer.googleCalendar,
            helper: serviceContainer.helper,
        }),
    });

    Object.assign(serviceContainer, {
        authControllerAdmin: new controllers.admin.AuthController({
            logger: serviceContainer.logger,
            userService: serviceContainer.userService,
            authService: serviceContainer.authService,
            loggerService: serviceContainer.loggerService,
            accountService: serviceContainer.accountService,
        }),
        exerciseControllerAdmin: new controllers.admin.ExerciseController({
            logger: serviceContainer.logger,
            exerciseService: serviceContainer.exerciseService,
            loggerService: serviceContainer.loggerService,
            storage: serviceContainer.storage,
            awsStorage: serviceContainer.awsStorage,
        }),
        accountControllerAdmin: new controllers.admin.AccountController({
            logger: serviceContainer.logger,
            accountService: serviceContainer.accountService,
            loggerService: serviceContainer.loggerService,
            scheduleService: serviceContainer.scheduleService,
            helper: serviceContainer.helper,
        }),
        practiceControllerAdmin: new controllers.admin.PracticeController({
            logger: serviceContainer.logger,
            practiceService: serviceContainer.practiceService,
            loggerService: serviceContainer.loggerService,
        }),
        statsControllerAdmin: new controllers.admin.StatsController({
            logger: serviceContainer.logger,
            statsService: serviceContainer.statsService,
        }),
        selectionControllerAdmin: new controllers.admin.SelectionController({
            logger: serviceContainer.logger,
            selectionService: serviceContainer.selectionService,
        }),
        educationControllerAdmin: new controllers.admin.EducationController({
            logger: serviceContainer.logger,
            educationService: serviceContainer.educationService,
            userService: serviceContainer.userService,
            loggerService: serviceContainer.loggerService,
        }),
        workoutControllerAdmin: new controllers.admin.WorkoutController({
            logger: serviceContainer.logger,
            workoutService: serviceContainer.workoutService,
            userService: serviceContainer.userService,
            loggerService: serviceContainer.loggerService,
        }),
        settingsControllerAdmin: new controllers.admin.SettingsController({
            logger: serviceContainer.logger,
            settingsService: serviceContainer.settingsService,
        }),
        forgotPasswordControllerAdmin: new controllers.admin.ForgotPasswordController({
            logger: serviceContainer.logger,
            authService: serviceContainer.authService,
            userService: serviceContainer.userService,
            emailService: serviceContainer.emailService,
            verificationService: serviceContainer.verificationService,
            loggerService: serviceContainer.loggerService,
        }),
        notificationControllerAdmin: new controllers.admin.NotificationController({
            logger: serviceContainer.logger,
            notificationService: serviceContainer.notificationService,
        }),
        verificationControllerAdmin: new controllers.admin.VerificationController({
            logger: serviceContainer.logger,
            verificationService: serviceContainer.verificationService,
            userService: serviceContainer.userService,
        }),
        chatGroupControllerAdmin: new controllers.admin.ChatGroupController({
            logger: serviceContainer.logger,
            chatService: serviceContainer.chatService,
        }),
        chatProviderControllerAdmin: new controllers.admin.ChatProviderController({
            logger: serviceContainer.logger,
            chatService: serviceContainer.chatService,
        }),
        pfPlanControllerAdmin: new controllers.admin.PfPlanController({
            logger: serviceContainer.logger,
            pfPlanService: serviceContainer.pfPlanService,
            userService: serviceContainer.userService,
            loggerService: serviceContainer.loggerService,
        }),
        userControllerAdmin: new controllers.admin.UserController({
            logger: serviceContainer.logger,
            helper: serviceContainer.helper,
            userService: serviceContainer.userService,
            verificationService: serviceContainer.verificationService,
            authService: serviceContainer.authService,
            pfPlanService: serviceContainer.pfPlanService,
            miscellaneousService: serviceContainer.miscellaneousService,
            notificationService: serviceContainer.notificationService,
            emailService: serviceContainer.emailService,
            loggerService: serviceContainer.loggerService,
            fireStore: serviceContainer.fireStore,
            chatAiService: serviceContainer.chatAiService,
            chatService: serviceContainer.chatService,
            scheduleService: serviceContainer.scheduleService,
            inviteService: serviceContainer.inviteService,
            userFormAnswersService: serviceContainer.userFormAnswersService,
        }),
        meetingControllerAdmin: new controllers.admin.MeetingController({
            logger: serviceContainer.logger,
            meetingService: serviceContainer.meetingService,
            loggerService: serviceContainer.loggerService,
            inviteService: serviceContainer.inviteService,
            calendarConnectionService: serviceContainer.calendarConnectionService,
        }),
        promoCodeControllerAdmin: new controllers.admin.PromoCodeController({
            logger: serviceContainer.logger,
            loggerService: serviceContainer.loggerService,
            promoCodeService: serviceContainer.promoCodeService,
        }),
        miscellaneousControllerAdmin: new controllers.admin.MiscellaneousController({
            logger: serviceContainer.logger,
            miscellaneousService: serviceContainer.miscellaneousService,
            paymentService: serviceContainer.paymentService,
            loggerService: serviceContainer.loggerService,
            emailService: serviceContainer.emailService,
            userService: serviceContainer.userService,
            stripe: serviceContainer.stripe,
        }),
        scheduleControllerAdmin: new controllers.admin.ScheduleController({
            logger: serviceContainer.logger,
            scheduleService: serviceContainer.scheduleService,
            loggerService: serviceContainer.loggerService,
            meetingService: serviceContainer.meetingService,
        }),
        bladderDiaryControllerAdmin: new controllers.admin.BladderDiaryController({
            logger: serviceContainer.logger,
            bladderDiaryService: serviceContainer.bladderDiaryService,
            loggerService: serviceContainer.loggerService,
        }),
        bowelDiaryControllerAdmin: new controllers.admin.BowelDiaryController({
            logger: serviceContainer.logger,
            bowelDiaryService: serviceContainer.bowelDiaryService,
            loggerService: serviceContainer.loggerService,
        }),
        userToolsControllerAdmin: new controllers.admin.UserToolsController({
            logger: serviceContainer.logger,
            userToolsService: serviceContainer.userToolsService,
            loggerService: serviceContainer.loggerService,
        }),
        customFormControllerAdmin: new controllers.admin.CustomFormController({
            customFormService: serviceContainer.customFormService,
            loggerService: serviceContainer.loggerService,
        }),
        calendarConnectionControllerAdmin: new controllers.admin.CalendarConnectionController({
            calendarConnectionService: serviceContainer.calendarConnectionService,
        }),
    });

    Object.assign(serviceContainer, {
        authController: new controllers.AuthController({
            logger: serviceContainer.logger,
            userService: serviceContainer.userService,
            authService: serviceContainer.authService,
            notificationService: serviceContainer.notificationService,
            loggerService: serviceContainer.loggerService,
        }),
        bladderDiaryController: new controllers.BladderDiaryController({
            logger: serviceContainer.logger,
            bladderDiaryService: serviceContainer.bladderDiaryService,
            loggerService: serviceContainer.loggerService,
        }),
        bowelDiaryController: new controllers.BowelDiaryController({
            logger: serviceContainer.logger,
            bowelDiaryService: serviceContainer.bowelDiaryService,
            loggerService: serviceContainer.loggerService,
        }),
        userToolsController: new controllers.UserToolsController({
            logger: serviceContainer.logger,
            userToolsService: serviceContainer.userToolsService,
            loggerService: serviceContainer.loggerService,
        }),
        userFormAnswerController: new controllers.UserFormAnswerController({
            userFormAnswerService: serviceContainer.userFormAnswersService,
            loggerService: serviceContainer.loggerService,
        }),
        customFormController: new controllers.CustomFormController({
            customFormService: serviceContainer.customFormService,
        }),
        userController: new controllers.UserController({
            logger: serviceContainer.logger,
            helper: serviceContainer.helper,
            userService: serviceContainer.userService,
            verificationService: serviceContainer.verificationService,
            authService: serviceContainer.authService,
            pfPlanService: serviceContainer.pfPlanService,
            miscellaneousService: serviceContainer.miscellaneousService,
            notificationService: serviceContainer.notificationService,
            emailService: serviceContainer.emailService,
            loggerService: serviceContainer.loggerService,
            fireStore: serviceContainer.fireStore,
            chatAiService: serviceContainer.chatAiService,
            chatService: serviceContainer.chatService,
            scheduleService: serviceContainer.scheduleService,
            inviteService: serviceContainer.inviteService,
            promoCodeService: serviceContainer.promoCodeService,
        }),
        selectionController: new controllers.SelectionController({
            logger: serviceContainer.logger,
            selectionService: serviceContainer.selectionService,
        }),
        verificationController: new controllers.VerificationController({
            logger: serviceContainer.logger,
            verificationService: serviceContainer.verificationService,
            userService: serviceContainer.userService,
            authService: serviceContainer.authService,
        }),
        forgotPasswordController: new controllers.ForgotPasswordController({
            logger: serviceContainer.logger,
            authService: serviceContainer.authService,
            userService: serviceContainer.userService,
            emailService: serviceContainer.emailService,
            verificationService: serviceContainer.verificationService,
            loggerService: serviceContainer.loggerService,
        }),
        workoutController: new controllers.WorkoutController({
            logger: serviceContainer.logger,
            workoutService: serviceContainer.workoutService,
            userService: serviceContainer.userService,
            loggerService: serviceContainer.loggerService,
        }),
        pfPlanController: new controllers.PfPlanController({
            logger: serviceContainer.logger,
            pfPlanService: serviceContainer.pfPlanService,
            userService: serviceContainer.userService,
            loggerService: serviceContainer.loggerService,
        }),
        educationController: new controllers.EducationController({
            logger: serviceContainer.logger,
            educationService: serviceContainer.educationService,
            userService: serviceContainer.userService,
            loggerService: serviceContainer.loggerService,
        }),
        opengraphController: new controllers.OpengraphController({
            database: serviceContainer.database,
            userService: serviceContainer.userService,
        }),
        miscellaneousController: new controllers.MiscellaneousController({
            logger: serviceContainer.logger,
            helper: serviceContainer.helper,
            miscellaneousService: serviceContainer.miscellaneousService,
            paymentService: serviceContainer.paymentService,
            loggerService: serviceContainer.loggerService,
            emailService: serviceContainer.emailService,
            userService: serviceContainer.userService,
            stripe: serviceContainer.stripe,
        }),
        notificationController: new controllers.NotificationController({
            logger: serviceContainer.logger,
            notificationService: serviceContainer.notificationService,
        }),
        chatAiController: new controllers.ChatAiController({
            logger: serviceContainer.logger,
            chatAiService: serviceContainer.chatAiService,
        }),

        socketChatAiController: new controllers.socket.ChatAiController({
            logger: serviceContainer.logger,
            chatAiService: serviceContainer.chatAiService,
            userService: serviceContainer.userService,
            fireStore: serviceContainer.fireStore,
            repositories: serviceContainer.repositories,
            keyManager: serviceContainer.keyManager,
        }),
        chatProviderController: new controllers.ChatProviderController({
            logger: serviceContainer.logger,
            chatService: serviceContainer.chatService,
        }),
        socketChatProviderController: new controllers.socket.ChatProviderController({
            logger: serviceContainer.logger,
            chatService: serviceContainer.chatService,
            userService: serviceContainer.userService,
            repositories: serviceContainer.repositories,
            keyManager: serviceContainer.keyManager,
        }),
        chatGroupController: new controllers.ChatGroupController({
            logger: serviceContainer.logger,
            chatService: serviceContainer.chatService,
        }),
        socketChatGroupController: new controllers.socket.ChatGroupController({
            logger: serviceContainer.logger,
            chatService: serviceContainer.chatService,
            userService: serviceContainer.userService,
            repositories: serviceContainer.repositories,
            keyManager: serviceContainer.keyManager,
        }),
        scheduleController: new controllers.ScheduleController({
            logger: serviceContainer.logger,
            scheduleService: serviceContainer.scheduleService,
            meetingService: serviceContainer.meetingService,
            loggerService: serviceContainer.loggerService,
        }),
        meetingController: new controllers.MeetingController({
            logger: serviceContainer.logger,
            meetingService: serviceContainer.meetingService,
            loggerService: serviceContainer.loggerService,
            inviteService: serviceContainer.inviteService,
            calendarConnectionService: serviceContainer.calendarConnectionService,
        }),
        socketMeetingController: new controllers.socket.MeetingController({
            logger: serviceContainer.logger,
            meetingService: serviceContainer.meetingService,
            userService: serviceContainer.userService,
            loggerService: serviceContainer.loggerService,
        }),
        paymentController: new controllers.PaymentController({
            logger: serviceContainer.logger,
            userService: serviceContainer.userService,
            paymentService: serviceContainer.paymentService,
        }),
        providerConnectController: new controllers.ProviderConnectController({
            providerConnectService: serviceContainer.providerConnectService,
        }),
        promoCodeController: new controllers.PromoCodeController({
            logger: serviceContainer.logger,
            loggerService: serviceContainer.loggerService,
            promoCodeService: serviceContainer.promoCodeService,
        }),
        eventController: new controllers.EventController({
            logger: serviceContainer.logger,
            eventService: serviceContainer.eventService,
            loggerService: serviceContainer.loggerService,
        }),
    });

    setSendgridMarketingListSyncDelegate(async (userIds) => {
        const { Users } = serviceContainer.database.models;
        const rows = await Users.findAll({
            attributes: ['id'],
            where: { id: userIds, account_type_id: USER_ACCOUNT_TYPE_ID },
            raw: true,
        });
        for (const { id } of rows) {
            await serviceContainer.mailingListService.syncEndUserMarketingListsByType(id);
        }
    });

    return serviceContainer;
};
