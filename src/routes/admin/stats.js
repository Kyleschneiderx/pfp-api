import express from 'express';
import resolveRoute from '../../middlewares/resolve-route.js';

export default ({ statsControllerAdmin, resourceResolver }) => {
    const router = express.Router();

    router.get('/user-summary', resolveRoute(resourceResolver, statsControllerAdmin.handleGetUserSummaryRoute.bind(statsControllerAdmin)));

    router.get('/page-tracking', resolveRoute(resourceResolver, statsControllerAdmin.handlePageTrackingStatsRoute.bind(statsControllerAdmin)));

    router.get('/user-coach-prompt', resolveRoute(resourceResolver, statsControllerAdmin.handleAiMessageStatsRoute.bind(statsControllerAdmin)));

    return router;
};
