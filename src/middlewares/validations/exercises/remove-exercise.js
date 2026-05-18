import * as commonValidation from '../common/index.js';
import * as exceptions from '../../../exceptions/index.js';

export default ({ exerciseService, database }) => [
    commonValidation.providerOwnershipValidation({
        param: 'exercise',
        load: async (id) => {
            const exercise = await database.models.Exercises.findByPk(id);
            if (!exercise) throw new exceptions.NotFound('No record found');
            return exercise;
        },
    }),
    commonValidation.exerciseIdValidation({ exerciseService, field: 'exercise' }).custom(async (value) => {
        if (await exerciseService.isExerciseAssociatedWithWorkout(value)) {
            throw new Error('Exercise is associated with workout');
        }

        if (await exerciseService.isExerciseAssociatedWithPfPlan(value)) {
            throw new Error('Exercise is associated with PF plan');
        }

        return true;
    }),
];
