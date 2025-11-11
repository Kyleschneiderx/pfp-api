import express from 'express';

export default ({ miscellaneousController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(miscellaneousController);

    router.post('/revenuecat', resolver.resolve('handleRevenuecatWebhookRoute'));

    return router;
};
