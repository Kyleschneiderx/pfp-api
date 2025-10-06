import express from 'express';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import pLimit from 'p-limit';
import { parse } from 'fast-csv';
import { Readable } from 'stream';
import routeV1Auth from './v1/auth.js';
import routeV1Users from './v1/users.js';
import routeV1Selections from './v1/selections.js';
import routeV1Verifications from './v1/verifications.js';
import routeV1ForgotPassword from './v1/forgot-password.js';
import routeV1Exercises from './v1/exercises.js';
import routeV1Workouts from './v1/workouts.js';
import routeV1PfPlans from './v1/pf-plans.js';
import routeV1Educations from './v1/educations.js';
import routeV1Miscellaneous from './v1/miscellaneous.js';
import routeV1Notifications from './v1/notifications.js';
import routeV1ChatAi from './v1/chat-ai.js';
import routeV1ChatProvider from './v1/chat-providers.js';
import routeV1ChatGroup from './v1/chat-groups.js';
import routeV1Settings from './v1/settings.js';
import routeV1Stats from './v1/stats.js';
import routeV1Schedules from './v1/schedules.js';
import routeV1Meetings from './v1/meetings.js';
import routeV1Payments from './v1/payments.js';
import routeAsset from './assets.js';
import routeScripts from './scripts.js';
import * as middlewares from '../middlewares/index.js';
import { ACTIVE_STATUS_ID, APP_SETUP_ACCOUNT_URL, PREMIUM_USER_TYPE_ID } from '../constants/index.js';

export default ({
    apiLogger,
    jwt,
    file,
    password,
    authController,
    userController,
    userService,
    selectionController,
    selectionService,
    loggerService,
    authService,
    verificationController,
    verificationService,
    forgotPasswordController,
    exerciseController,
    exerciseService,
    helper,
    workoutController,
    workoutService,
    pfPlanController,
    pfPlanService,
    educationController,
    educationService,
    miscellaneousController,
    miscellaneousService,
    notificationController,
    revenuecat,
    database,
    fireStore,
    chatAiController,
    chatAiService,
    settingsController,
    statsController,
    keyManager,
    chatProviderController,
    chatGroupController,
    repositories,
    scheduleController,
    scheduleService,
    meetingController,
    meetingService,
    paymentController,
    paymentService,
    emailService,
}) => {
    const router = express.Router();

    const verifyAuth = middlewares.verifyAuth({
        jwt: jwt,
        exceptions: ['/api/v1/users/signup'],
        userService: userService,
    });

    const verifyPremiumUser = middlewares.verifyPremiumUser({ userService });

    router.get('/chatbot', async (req, res) => {
        const messages = await chatAiService.getDemoConversation();

        return res.json({ messages: messages });
    });

    router.post('/chatbot', async (req, res) => {
        const response = await chatAiService.postMessageToAiCoach({
            userId: 3,
            message: req.body.message,
        });

        return res.json({ message: response.message });
    });

    router.delete('/chatbot', async (req, res) => {
        await chatAiService.resetDemoConversation();

        return res.status(204).send();
    });

    router.get('/chatbot/settings', async (req, res) => {
        const prompt = await chatAiService.getAiCoachPrompt();

        return res.json({
            prompt: prompt.value,
        });
    });

    router.put('/chatbot/settings', async (req, res) => {
        await chatAiService.updateAiCoachPrompt(req.body.prompt);

        return res.json({ message: 'Settings updated.' });
    });

    router.post('/v1/custom/upload', async (req, res) => {
        res.json({
            body: req.body,
        });
    });

    router.use('/assets', routeAsset({ helper: helper }));

    router.use('/email-assets', express.static(path.join(__dirname, 'templates/assets')));

    router.post('/v1/custom/exercise', async (req, res) => {
        const fetchAsset = async (url) => {
            try {
                if (url.includes('drive.google')) {
                    const id = url.split('/view')[0].split('/').pop();
                    url = `https://drive.google.com/uc?export=download&id=${id}`;
                }
                const response = await fetch(url);
                const contentType = response.headers.get('content-type');
                const contentLength = response.headers.get('content-length');
                const arrayBuffer = await response.arrayBuffer();

                return {
                    name: `${uuidv4()}.${file.getExtensionByMimeType(contentType)?.toLowerCase()}`,
                    data: Buffer.from(arrayBuffer),
                    mimetype: contentType,
                    size: Number(contentLength),
                };
            } catch (error) {
                throw new Error('Failed to process asset URL.');
            }
        };

        const exercises = await Promise.all(
            req.body.map(async (body) => {
                const fetchResponse = await Promise.all([fetchAsset(body.photo), fetchAsset(body.video)]);

                return exerciseService.createExercise({
                    name: body.name,
                    categoryId: 2,
                    sets: body.sets,
                    reps: body.reps,
                    hold: body.hold,
                    description: body.description,
                    howTo: body.how_to,
                    photo: fetchResponse[0],
                    video: fetchResponse[1],
                });
            }),
        );

        res.status(201).json(exercises);
    });

    router.post('/researchers-invite', async (req, res) => {
        const { file: csvFile } = req.files;
        if (!csvFile) {
            return res.status(500).json({ msg: 'No uploaded file' });
        }

        const stream = Readable.from(csvFile.data);

        const rows = [];

        stream
            .pipe(parse({ headers: true }))
            .on('error', (error) => {
                res.status(500).json({ error: error.message });
            })
            .on('data', async (row) => {
                rows.push(row);
            })
            .on('end', async (rowCount) => {
                if (!rows.length) {
                    console.log(rows);
                    return res.status(500).json({ msg: 'No data found in the file' });
                }

                const limit = pLimit(10);

                let processed = 0;

                const processedRows = [];

                await Promise.all(
                    rows.map((row, index) =>
                        limit(async () => {
                            try {
                                console.log('start process', index);

                                const email = row.Email;

                                const emailExist = await userService.isEmailExist(email);

                                let registered = false;

                                let invited = false;

                                if (!emailExist) {
                                    processed += 1;
                                    const user = await userService.createUserAccount({
                                        email: email,
                                        name: `${row['First Name']} ${row.Lastname}`,
                                        birthdate: row?.DOB,
                                        typeId: PREMIUM_USER_TYPE_ID,
                                        statusId: ACTIVE_STATUS_ID,
                                    });

                                    const token = authService.generateSession(user);

                                    invited = await emailService.sendInviteEmail({
                                        link: `${APP_SETUP_ACCOUNT_URL}${token.access}`,
                                        receiver: {
                                            address: user.email,
                                            name: user.dataValues.user_profile.name,
                                        },
                                    });

                                    registered = !!user;
                                }

                                await new Promise((resolve) => setTimeout(resolve, 1000));

                                processedRows.push({ ...row, registered, invited: !!invited });

                                console.log('end process', index);
                            } catch (error) {
                                console.log('ERROR: ');
                                console.log(error);
                            }
                        }),
                    ),
                );

                return res.json({ rows: processed, data: processedRows });
            });
    });

    router.use(
        middlewares.apiLogger({
            logger: apiLogger,
            loggerService: loggerService,
        }),
    );

    router.use(
        '/v1/auths',
        routeV1Auth({
            authController: authController,
            userService: userService,
            password: password,
            authService: authService,
            verifyAuth: verifyAuth,
        }),
    );

    router.use(
        '/v1/verifications',
        routeV1Verifications({
            verificationController: verificationController,
            verificationService: verificationService,
            authService: authService,
            userController: userController,
            userService: userService,
        }),
    );

    router.use(
        '/v1/forgot-password',
        routeV1ForgotPassword({
            forgotPasswordController: forgotPasswordController,
            userService: userService,
            verificationService: verificationService,
            authService: authService,
            password: password,
        }),
    );

    router.use(
        '/v1/misc',
        routeV1Miscellaneous({
            miscellaneousController: miscellaneousController,
            miscellaneousService: miscellaneousService,
            revenuecat: revenuecat,
            verifyAuth: verifyAuth,
        }),
    );

    router.use(verifyAuth);

    router.use(
        '/scripts',
        routeScripts({ verifyAdmin: middlewares.verifyAdmin, database, helper, fireStore, chatAiService, keyManager, repositories }),
    );

    router.use(
        '/v1/chat/ai',
        routeV1ChatAi({
            chatAiController: chatAiController,
        }),
    );

    router.use(
        '/v1/chats/ai',
        routeV1ChatAi({
            chatAiController: chatAiController,
        }),
    );

    router.use(
        '/v1/chats/providers',
        routeV1ChatProvider({
            chatProviderController: chatProviderController,
        }),
    );

    router.use(
        '/v1/chats/groups',
        routeV1ChatGroup({
            chatGroupController: chatGroupController,
        }),
    );

    router.use(
        '/v1/stats',
        routeV1Stats({
            verifyAdmin: middlewares.verifyAdmin,
            statsController: statsController,
        }),
    );

    router.use(
        '/v1/settings',
        routeV1Settings({
            verifyAdmin: middlewares.verifyAdmin,
            settingsController: settingsController,
        }),
    );

    router.use(
        '/v1/selections',
        routeV1Selections({
            verifyAdmin: middlewares.verifyAdmin,
            selectionController: selectionController,
            selectionService: selectionService,
            miscellaneousService: miscellaneousService,
        }),
    );

    router.use(
        '/v1/users',
        routeV1Users({
            verifyAdmin: middlewares.verifyAdmin,
            verifyUser: middlewares.verifyUser,
            userController: userController,
            userService: userService,
            selectionService: selectionService,
            file: file,
            verificationService: verificationService,
            authService: authService,
            password: password,
            pfPlanService: pfPlanService,
            miscellaneousService: miscellaneousService,
            verifyPremiumUser: verifyPremiumUser,
            educationService: educationService,
            exerciseService: exerciseService,
        }),
    );

    router.use(
        '/v1/exercises',
        routeV1Exercises({
            verifyAdmin: middlewares.verifyAdmin,
            exerciseController: exerciseController,
            exerciseService: exerciseService,
            selectionService: selectionService,
            file: file,
        }),
    );

    router.use(
        '/v1/workouts',
        routeV1Workouts({
            verifyAdmin: middlewares.verifyAdmin,
            verifyUser: middlewares.verifyUser,
            workoutController: workoutController,
            workoutService: workoutService,
            exerciseService: exerciseService,
            selectionService: selectionService,
            file: file,
            verifyPremiumUser: verifyPremiumUser,
        }),
    );

    router.use(
        '/v1/pf-plans',
        routeV1PfPlans({
            verifyAdmin: middlewares.verifyAdmin,
            verifyUser: middlewares.verifyUser,
            pfPlanController: pfPlanController,
            pfPlanService: pfPlanService,
            exerciseService: exerciseService,
            selectionService: selectionService,
            file: file,
            educationService: educationService,
            verifyPremiumUser: verifyPremiumUser,
        }),
    );

    router.use(
        '/v1/educations',
        routeV1Educations({
            verifyAdmin: middlewares.verifyAdmin,
            verifyUser: middlewares.verifyUser,
            educationController: educationController,
            educationService: educationService,
            selectionService: selectionService,
            file: file,
            pfPlanService: pfPlanService,
            verifyPremiumUser: verifyPremiumUser,
        }),
    );

    router.use(
        '/v1/notifications',
        routeV1Notifications({
            verifyUser: middlewares.verifyUser,
            verifyAdmin: middlewares.verifyAdmin,
            notificationController: notificationController,
            verifyPremiumUser: verifyPremiumUser,
        }),
    );

    router.use(
        '/v1/schedules',
        routeV1Schedules({
            verifyAdmin: middlewares.verifyAdmin,
            scheduleController: scheduleController,
            scheduleService: scheduleService,
            meetingService: meetingService,
        }),
    );

    router.use(
        '/v1/meetings',
        routeV1Meetings({
            verifyAdmin: middlewares.verifyAdmin,
            meetingController: meetingController,
            meetingService: meetingService,
            scheduleService: scheduleService,
            paymentService: paymentService,
        }),
    );

    router.use(
        '/v1/payments',
        routeV1Payments({
            paymentController: paymentController,
            paymentService: paymentService,
            meetingService: meetingService,
            verifyAdmin: middlewares.verifyAdmin,
            verifyUser: middlewares.verifyUser,
        }),
    );

    router.get('/', (req, res) => {
        res.send('Welcome!');
    });

    return router;
};
