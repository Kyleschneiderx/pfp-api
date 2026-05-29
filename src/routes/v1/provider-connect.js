import express from 'express';

export default ({ providerConnectController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(providerConnectController);

    router.post('/account', resolver.resolve('handleCreateAccountRoute'));

    router.get('/account', resolver.resolve('handleGetAccountRoute'));

    router.post('/onboarding-link', resolver.resolve('handleOnboardingLinkRoute'));

    router.post('/dashboard-link', resolver.resolve('handleDashboardLinkRoute'));

    return router;
};
