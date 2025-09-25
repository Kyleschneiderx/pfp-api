import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/schedules/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyAdmin, scheduleController, scheduleService }) => {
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

    router.use(verifyAdmin);

    router.post('/', validateInput(validations.createScheduleValidation()), scheduleController.handleCreateScheduleRoute.bind(scheduleController));

    router.delete(
        '/:id',
        validateInput([commonValidations.scheduleIdValidation({ scheduleService })]),
        scheduleController.handleRemoveScheduleRoute.bind(scheduleController),
    );

    router.put(
        '/:id',
        validateInput(validations.updateScheduleValidation({ scheduleService })),
        scheduleController.handleUpdateScheduleRoute.bind(scheduleController),
    );

    return router;
};
