import express from 'express';
import * as validations from '../../middlewares/validations/meetings/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ meetingControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(meetingControllerAdmin);

    router.get('/', resolver.validate(validations.getMeetingsValidation()).resolve('handleGetMeetingsRoute'));

    router.put('/:id/cancel', resolver.validate(commonValidations.meetingIdValidation(container)).resolve('handleCancelMeetingRoute'));

    router.get('/:id', resolver.resolve('handleGetMeetingRoute'));

    router.put('/:id/complete', resolver.resolve('handleCompleteMeetingRoute'));

    router.put('/:id/draft', resolver.resolve('handleDraftMeetingRoute'));

    router.post('/:id/transcribe', resolver.resolve('handleTranscribeMeetingRoute'));

    router.post('/:id/generate-soap-notes', resolver.resolve('handleGenerateNotesRoute'));

    router.delete('/:id', resolver.resolve('handleRemoveMeetingRoute'));

    router.put('/:id', resolver.resolve('handleUpdateMeetingRoute'));

    return router;
};
