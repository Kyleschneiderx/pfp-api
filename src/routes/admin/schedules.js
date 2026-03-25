import express from 'express';
import * as validations from '../../middlewares/validations/schedules/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ scheduleControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(scheduleControllerAdmin);

    router.get('/', resolver.validate(validations.getSchedulesValidation()).resolve('handleGetSchedulesRoute'));

    router.get(
        '/:id',
        resolver
            .validate(commonValidations.scheduleIdValidation(container))
            .validate(validations.getScheduleMeetingsValidation())
            .resolve('handleGetScheduleRoute'),
    );

    router.post('/', resolver.validate(validations.createScheduleValidation()).resolve('handleCreateScheduleRoute'));

    router.delete('/:id', resolver.validate(commonValidations.scheduleIdValidation(container)).resolve('handleRemoveScheduleRoute'));

    router.put('/:id', resolver.validate(validations.updateScheduleValidation(container)).resolve('handleUpdateScheduleRoute'));

    return router;
};
