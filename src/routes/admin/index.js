import express from 'express';
import * as middlewares from '../../middlewares/index.js';
import auths from './auth.js';
import bladderDiary from './bladder-diary.js';
import bowelDiary from './bowel-diary.js';
import userTools from './user-tools.js';
import exercises from './exercises.js';
import accounts from './accounts.js';
import practices from './practices.js';
import stats from './stats.js';
import users from './users.js';
import meetings from './meetings.js';
import notifications from './notifications.js';
import workouts from './workouts.js';
import settings from './settings.js';
import selections from './selections.js';
import schedules from './schedules.js';
import educations from './educations.js';
import pfPlans from './pf-plans.js';
import chatGroups from './chat-groups.js';
import chatProviders from './chat-providers.js';
import forgotPassword from './forgot-password.js';
import verifications from './verifications.js';
import promoCodes from './promo-codes.js';
import miscellaneous from './miscellaneous.js';
import customForms from './custom-forms.js';
import userFormAnswers from './user-form-answers.js';
import calendarConnections from './calendar-connections.js';

export default (container) => {
    const router = express.Router();

    const verifyAuth = middlewares.verifyAuth({ route: 'admin', ...container });

    const verifyAdmin = middlewares.verifyAdmin();

    router.use(
        '/auths',
        auths({
            ...container,
            verifyAuth,
            verifyAdmin,
        }),
    );

    router.use('/forgot-password', forgotPassword(container));

    router.use(verifyAuth);

    router.use(verifyAdmin);

    router.use('/exercises', exercises(container));

    router.use('/accounts', accounts(container));

    router.use('/bladder-diaries', bladderDiary(container));

    router.use('/bowel-diaries', bowelDiary(container));

    router.use('/user-tools', userTools(container));

    router.use('/practices', practices(container));

    router.use('/stats', stats(container));

    router.use('/users', users(container));

    router.use('/meetings', meetings(container));

    router.use('/workouts', workouts(container));

    router.use('/notifications', notifications(container));

    router.use('/settings', settings(container));

    router.use('/selections', selections(container));

    router.use('/schedules', schedules(container));

    router.use('/educations', educations(container));

    router.use('/pf-plans', pfPlans(container));

    router.use('/chats/groups', chatGroups(container));

    router.use('/chats/providers', chatProviders(container));

    router.use('/verifications', verifications(container));

    router.use('/promo-codes', promoCodes(container));

    router.use('/misc', miscellaneous(container));

    router.use('/custom-forms', customForms(container));
    router.use('/user-form-answers', userFormAnswers(container));
    router.use('/calendar-connections', calendarConnections(container));

    return router;
};
