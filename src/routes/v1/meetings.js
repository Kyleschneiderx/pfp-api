import express from 'express';
import * as validations from '../../middlewares/validations/meetings/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ meetingController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(meetingController);

    router.get('/', resolver.validate(validations.getMeetingsValidation()).resolve('handleGetMeetingsRoute'));

    router.put('/:id/cancel', resolver.validate(commonValidations.meetingIdValidation(container)).resolve('handleCancelMeetingRoute'));

    router.get('/:id', resolver.validate(commonValidations.meetingIdValidation(container)).resolve('handleGetMeetingRoute'));

    router.post('/', resolver.validate(validations.createMeetingValidation(container)).resolve('handleCreateMeetingRoute'));

    return router;
};
