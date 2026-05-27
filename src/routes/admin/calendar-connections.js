import express from 'express';

export default ({ calendarConnectionControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(calendarConnectionControllerAdmin);

    router.get('/status', resolver.resolve('handleGetConnectionStatusRoute'));

    router.post('/google/auth', resolver.resolve('handleInitiateGoogleAuthRoute'));

    router.delete('/google', resolver.resolve('handleDisconnectGoogleCalendarRoute'));

    return router;
};
