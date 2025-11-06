import express from 'express';

export default ({ settingsController }) => {
    const router = express.Router();

    router.get('/ai-coach', settingsController.handleGetAiCoachSettingsRoute.bind(settingsController));

    router.put('/ai-coach', settingsController.handleUpdateAiCoachSettingsRoute.bind(settingsController));

    return router;
};
