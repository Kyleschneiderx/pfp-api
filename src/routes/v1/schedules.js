import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/schedules/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ scheduleController, scheduleService }) => {
    const router = express.Router();

    router.get('/', validateInput(validations.getSchedulesValidation()), scheduleController.handleGetSchedulesRoute.bind(scheduleController));

    router.get(
        '/:id/meetings',
        validateInput([commonValidations.scheduleIdValidation({ scheduleService })]),
        scheduleController.handleGetScheduleMeetingsRoute.bind(scheduleController),
    );

    router.get(
        '/:id',
        [validateInput([commonValidations.scheduleIdValidation({ scheduleService })]), validateInput(validations.getScheduleMeetingsValidation())],
        scheduleController.handleGetScheduleRoute.bind(scheduleController),
    );

    return router;
};
