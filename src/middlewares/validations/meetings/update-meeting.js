import * as commonValidation from '../common/index.js';
import createScheduleValidation from './create-meeting.js';

export default ({ availabilityService, scheduleService }) => [
    commonValidation.scheduleIdValidation({ scheduleService }),
    ...createScheduleValidation({ availabilityService }),
];
