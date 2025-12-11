import express from 'express';
import * as validations from '../../middlewares/validations/schedules/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ scheduleController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(scheduleController);

    router.get('/', resolver.validate(validations.getSchedulesValidation()).resolve('handleGetSchedulesRoute'));

    router.get('/:schedule/meetings', resolver.resolve('handleGetScheduleMeetingsRoute'));

    router.get(
        '/:id',
        resolver
            .validate(commonValidations.scheduleIdValidation(container))
            .validate(validations.getScheduleMeetingsValidation())
            .resolve('handleGetScheduleRoute'),
    );

    return router;
};
