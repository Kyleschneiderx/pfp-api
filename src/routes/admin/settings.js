import express from 'express';

export default ({ settingsControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(settingsControllerAdmin);

    router.get('/ai-coach', resolver.resolve('handleGetAiCoachSettingsRoute'));

    router.put('/ai-coach', resolver.resolve('handleUpdateAiCoachSettingsRoute'));

    return router;
};
