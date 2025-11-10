import express from 'express';
import * as validations from '../../middlewares/validations/miscellaneous/index.js';

export default ({ miscellaneousController, verifyAuth, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(miscellaneousController);

    router.post('/page-tracking', resolver.resolve('handlePageTrackingRoute'));

    router.use(verifyAuth);

    router.get('/privacy-policy', resolver.resolve('handleGetPrivacyPolicyRoute'));

    router.get('/about-app', resolver.resolve('handleGetAboutAppRoute'));

    router.get('/survey', resolver.resolve('handleGetSurveyQuestionsRoute'));

    router.post('/payment', resolver.resolve('handleCreatePaymentRoute'));

    router.post('/contact-support', resolver.resolve('handleSendContactSupportRoute'));

    router.post('/feedback', resolver.validate(validations.sendFeedback()).resolve('handleSendFeedbackRoute'));

    router.post('/join-waitlist', resolver.resolve('handleJoinWaitlistRoute'));

    return router;
};
