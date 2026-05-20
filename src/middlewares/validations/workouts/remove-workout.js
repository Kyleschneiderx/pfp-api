import * as commonValidation from '../common/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ workoutService, database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'workout',
        load: async (id) => {
            const workout = await database.models.Workouts.findByPk(id);
            if (!workout) throw new exceptions.NotFound('No record found');
            return workout;
        },
    }),
    commonValidation.workoutIdValidation({ workoutService, field: 'workout' }),
];
