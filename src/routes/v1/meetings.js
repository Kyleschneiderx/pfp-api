import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/meetings/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ meetingController, scheduleService, meetingService, verifyAdmin, paymentService }) => {
    const router = express.Router();

    router.get('/', validateInput(validations.getMeetingsValidation()), meetingController.handleGetMeetingsRoute.bind(meetingController));

    router.put(
        '/:id/cancel',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleCancelMeetingRoute.bind(meetingController),
    );

    router.get(
        '/:id',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleGetMeetingRoute.bind(meetingController),
    );

    router.post(
        '/',
        validateInput(validations.createMeetingValidation({ meetingService, scheduleService, paymentService })),
        meetingController.handleCreateMeetingRoute.bind(meetingController),
    );

    router.use(verifyAdmin);

    router.put(
        '/:id/complete',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleCompleteMeetingRoute.bind(meetingController),
    );

    router.put(
        '/:id/draft',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleDraftMeetingRoute.bind(meetingController),
    );

    router.post(
        '/:id/transcribe',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleTranscribeMeetingRoute.bind(meetingController),
    );

    router.post(
        '/:id/generate-soap-notes',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleGenerateNotesRoute.bind(meetingController),
    );

    router.delete(
        '/:id',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleRemoveMeetingRoute.bind(meetingController),
    );

    router.put(
        '/:id',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleUpdateMeetingRoute.bind(meetingController),
    );

    return router;
};
