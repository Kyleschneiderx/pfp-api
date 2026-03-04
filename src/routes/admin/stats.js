import express from 'express';

export default ({ statsControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(statsControllerAdmin);

    router.get('/user-summary', resolver.resolve('handleGetUserSummaryRoute'));
    router.get('/invite', resolver.resolve('handleInviteStatsRoute'));
    router.get('/visit-payment', resolver.resolve('handleVisitPaymentStatsRoute'));

    router.get('/page-tracking', resolver.resolve('handlePageTrackingStatsRoute'));

    router.get('/user-coach-prompt', resolver.resolve('handleAiMessageStatsRoute'));

    router.get('/promo-code', resolver.resolve('handlePromoCodeStatsRoute'));

    return router;
};
