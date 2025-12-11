import express from 'express';
import * as validations from '../../middlewares/validations/meetings/index.js';

export default ({ meetingControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(meetingControllerAdmin);

    router.get('/', resolver.validate(validations.getMeetingsValidation()).resolve('handleGetMeetingsRoute'));

    router.put('/:meeting/cancel', resolver.resolve('handleCancelMeetingRoute'));

    router.get('/:meeting', resolver.resolve('handleGetMeetingRoute'));

    router.put('/:meeting/complete', resolver.resolve('handleCompleteMeetingRoute'));

    router.put('/:meeting/draft', resolver.resolve('handleDraftMeetingRoute'));

    router.post('/:meeting/transcribe', resolver.resolve('handleTranscribeMeetingRoute'));

    router.post('/:meeting/generate-soap-notes', resolver.resolve('handleGenerateNotesRoute'));

    router.delete('/:meeting', resolver.resolve('handleRemoveMeetingRoute'));

    router.put('/:meeting', resolver.resolve('handleUpdateMeetingRoute'));

    return router;
};
