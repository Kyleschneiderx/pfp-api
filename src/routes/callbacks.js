import express from 'express';

export default ({ calendarConnectionControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(calendarConnectionControllerAdmin);

    router.get('/google-calendar', resolver.resolve('handleGoogleAuthCallbackRoute'));

    return router;
};
