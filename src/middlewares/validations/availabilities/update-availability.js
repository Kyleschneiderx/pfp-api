import * as commonValidation from '../common/index.js';
import createAvailabilityValidation from './create-availability.js';

export default ({ availabilityService }) => [commonValidation.availabilityIdValidation({ availabilityService }), ...createAvailabilityValidation()];
