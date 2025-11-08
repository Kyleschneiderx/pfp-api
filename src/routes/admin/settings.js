import express from 'express';

export default ({ settingsController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(settingsController);

    router.get('/ai-coach', resolver.resolve('handleGetAiCoachSettingsRoute'));

    router.put('/ai-coach', resolver.resolve('handleUpdateAiCoachSettingsRoute'));

    return router;
};
