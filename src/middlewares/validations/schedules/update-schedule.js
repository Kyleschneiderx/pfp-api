import * as commonValidation from '../common/index.js';
import createScheduleValidation from './create-schedule.js';

export default ({ availabilityService, scheduleService }) => [
    commonValidation.scheduleIdValidation({ scheduleService }),
    ...createScheduleValidation({ availabilityService }),
];
