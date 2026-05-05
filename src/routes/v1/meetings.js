import express from 'express';
import * as validations from '../../middlewares/validations/meetings/index.js';

export default ({ meetingController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(meetingController);

    router.get('/', resolver.validate(validations.getMeetingsValidation()).resolve('handleGetMeetingsRoute'));

    router.put('/:meeting/cancel', resolver.resolve('handleCancelMeetingRoute'));

    router.get('/:meeting/session', resolver.resolve('handleGetMeetingSessionRoute'));

    router.get('/:meeting', resolver.resolve('handleGetMeetingRoute'));

    router.post('/', resolver.validate(validations.createMeetingValidation(container)).resolve('handleCreateMeetingRoute'));

    return router;
};
