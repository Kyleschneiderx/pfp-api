import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/meetings/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ meetingController, scheduleService, meetingService }) => {
    const router = express.Router();

    router.get('/', validateInput(validations.getMeetingsValidation()), meetingController.handleGetMeetingsRoute.bind(meetingController));

    router.get(
        '/:id',
        validateInput([commonValidations.meetingIdValidation({ meetingService })]),
        meetingController.handleGetMeetingRoute.bind(meetingController),
    );

    router.post(
        '/',
        validateInput(validations.createMeetingValidation({ meetingService, scheduleService })),
        meetingController.handleCreateMeetingRoute.bind(meetingController),
    );

    router.delete(
        '/:id',
        // validateInput([commonValidations.scheduleIdValidation({ scheduleService })]),
        meetingController.handleRemoveMeetingRoute.bind(meetingController),
    );

    router.put(
        '/:id',
        // validateInput(validations.updateScheduleValidation({ scheduleService, meetingService })),
        meetingController.handleUpdateMeetingRoute.bind(meetingController),
    );

    return router;
};
