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
import routeV1Workouts from './v1/workouts.js';
import routeV1PfPlans from './v1/pf-plans.js';
import routeV1Educations from './v1/educations.js';
import routeV1Miscellaneous from './v1/miscellaneous.js';
import routeV1Notifications from './v1/notifications.js';
import routeV1ChatAi from './v1/chat-ai.js';
import routeV1ChatProvider from './v1/chat-providers.js';
import routeV1ChatGroup from './v1/chat-groups.js';
import routeV1Schedules from './v1/schedules.js';
import routeV1Meetings from './v1/meetings.js';
import routeV1Payments from './v1/payments.js';
import routeV1ProviderConnect from './v1/provider-connect.js';
import routeV1PromoCodes from './v1/promo-codes.js';
import routeV1Events from './v1/events.js';
import routeV1BladderDiary from './v1/bladder-diary.js';
import routeV1BowelDiary from './v1/bowel-diary.js';
import routeV1UserTools from './v1/user-tools.js';
import routeV1CustomForms from './v1/custom-forms.js';
import routeV1UserFormAnswers from './v1/user-form-answers.js';
import routeAsset from './assets.js';
import routeScripts from './scripts.js';
import routeAdmin from './admin/index.js';
import * as middlewares from '../middlewares/index.js';
import { ACTIVE_STATUS_ID, APP_SETUP_ACCOUNT_URL, DEEPLINK_URL_OPTIONS, PREMIUM_USER_TYPE_ID } from '../constants/index.js';

export default (container) => {
    const router = express.Router();

    const verifyAuth = middlewares.verifyAuth({
        exceptions: ['/api/v1/users/signup'],
        route: 'app',
        ...container,
    });

    const verifyUser = middlewares.verifyUser(container);

    const verifyAdmin = middlewares.verifyAdmin();

    const verifyProvider = middlewares.verifyProvider();

    const verifyPremiumUser = middlewares.verifyPremiumUser();

    router.use('/assets', routeAsset({ helper: container.helper, awsStorage: container.awsStorage, logger: container.logger }));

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
                    name: `${uuidv4()}.${container.file.getExtensionByMimeType(contentType)?.toLowerCase()}`,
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

                return container.exerciseService.createExercise({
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

                                const emailExist = await container.userService.isEmailExist(email);

                                let registered = false;

                                let invited = false;

                                if (!emailExist) {
                                    processed += 1;
                                    const user = await container.userService.create({
                                        email: email,
                                        name: `${row['First Name']} ${row.Lastname}`,
                                        birthdate: row?.DOB,
                                        typeId: PREMIUM_USER_TYPE_ID,
                                        statusId: ACTIVE_STATUS_ID,
                                    });

                                    const token = container.authService.generateSession(user);

                                    invited = await container.emailService.sendInviteEmail({
                                        link: container.helper.generateDeepLinkUrl({
                                            af_dp: `${APP_SETUP_ACCOUNT_URL}${token.access}`,
                                            ...DEEPLINK_URL_OPTIONS.setup_account,
                                        }),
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

    if (process.env.APP_ENV !== 'production') {
        router.use(middlewares.apiLogger(container));
    }

    router.use(
        '/v1/auths',
        routeV1Auth({
            ...container,
            verifyAuth,
        }),
    );

    router.use('/v1/verifications', routeV1Verifications(container));

    router.use('/v1/forgot-password', routeV1ForgotPassword(container));

    router.use(
        '/v1/misc',
        routeV1Miscellaneous({
            ...container,
            verifyAuth,
        }),
    );

    router.use(
        '/v1/pf-plans',
        routeV1PfPlans({
            verifyAuth: verifyAuth,
            verifyUser: verifyUser,
            verifyPremiumUser: verifyPremiumUser,
            ...container,
        }),
    );

    router.use('/admin', routeAdmin(container));

    router.use(verifyAuth);

    router.use(
        '/scripts',
        routeScripts({
            verifyAdmin,
            ...container,
        }),
    );

    router.use('/v1/chat/ai', routeV1ChatAi(container));

    router.use('/v1/chats/ai', routeV1ChatAi(container));

    router.use('/v1/chats/providers', routeV1ChatProvider(container));

    router.use('/v1/chats/groups', routeV1ChatGroup(container));

    router.use('/v1/selections', routeV1Selections(container));

    router.use(
        '/v1/users',
        routeV1Users({
            verifyUser: verifyUser,
            verifyPremiumUser: verifyPremiumUser,
            ...container,
        }),
    );

    router.use(
        '/v1/workouts',
        routeV1Workouts({
            verifyUser: verifyUser,
            verifyPremiumUser: verifyPremiumUser,
            ...container,
        }),
    );

    router.use(
        '/v1/educations',
        routeV1Educations({
            verifyUser: verifyUser,
            verifyPremiumUser: verifyPremiumUser,
            ...container,
        }),
    );

    router.use(
        '/v1/notifications',
        routeV1Notifications({
            verifyUser: verifyUser,
            verifyPremiumUser: verifyPremiumUser,
            ...container,
        }),
    );

    router.use('/v1/schedules', routeV1Schedules(container));

    router.use('/v1/meetings', routeV1Meetings(container));

    router.use(
        '/v1/payments',
        routeV1Payments({
            verifyUser: verifyUser,
            ...container,
        }),
    );

    router.use('/v1/provider/connect', verifyProvider, routeV1ProviderConnect(container));

    router.use('/v1/promo-codes', routeV1PromoCodes(container));

    router.use('/v1/events', routeV1Events(container));

    router.use(
        '/v1/bladder-diaries',
        routeV1BladderDiary({
            verifyUser: verifyUser,
            ...container,
        }),
    );

    router.use(
        '/v1/bowel-diaries',
        routeV1BowelDiary({
            verifyUser: verifyUser,
            ...container,
        }),
    );

    router.use(
        '/v1/user-tools',
        routeV1UserTools({
            verifyUser: verifyUser,
            ...container,
        }),
    );

    router.use('/v1/custom-forms', routeV1CustomForms(container));

    router.use('/v1/user-form-answers', routeV1UserFormAnswers(container));

    router.get('/', (req, res) => {
        res.send('Welcome!');
    });

    return router;
};
