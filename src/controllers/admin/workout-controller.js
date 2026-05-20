import { SYSTEM_AUDITS, ROLES } from '../../constants/index.js';
import WorkoutResource from '../../resources/workout-resource.js';

export default class WorkoutController {
    constructor({ workoutService, userService, loggerService }) {
        this.workoutService = workoutService;
        this.userService = userService;
        this.loggerService = loggerService;
    }

    async handleCreateWorkoutRoute({ req, res }) {
        const providerId = req.auth.roles.includes(ROLES.PROVIDER) ? req.auth.user_id : null;

        const workout = await this.workoutService.create({
            ...req.body,
            ...req.files,
            provider_id: providerId,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_WORKOUT, {
            resource_id: workout.id,
            resource_type: workout.constructor.getTableName(),
            name: workout.name,
        });

        return res.status(201).json(new WorkoutResource(workout));
    }

    async handleGetWorkoutsRoute({ req, res }) {
        const list = await this.workoutService.list({
            auth: req.auth,
            include: ['status'],
            ...req.query,
        });

        const { data, ...metadata } = list;
        return res.json({ data: WorkoutResource.collection(data), ...metadata });
    }

    async handleGetWorkoutRoute({ res, workout }) {
        await workout.reload({
            include: [
                { association: 'status' },
                { association: 'workout_exercises', include: [{ association: 'exercise', include: [{ association: 'exercise_category' }] }] },
            ],
            order: [
                ['workout_exercises', 'arrangement', 'ASC'],
                ['workout_exercises', 'id', 'ASC'],
            ],
        });

        return res.json(new WorkoutResource(workout));
    }

    async handleRemoveWorkoutRoute({ req, res, workout }) {
        await this.workoutService.remove(workout);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_WORKOUT, {
            resource_id: workout.id,
            resource_type: workout.constructor.getTableName(),
            name: workout.name,
        });

        return res.json({ msg: 'Successfully removed workout.' });
    }

    async handleUpdateWorkoutRoute({ req, res, workout }) {
        await this.workoutService.update(workout, {
            ...req.body,
            ...req.files,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_WORKOUT, {
            resource_id: workout.id,
            resource_type: workout.constructor.getTableName(),
            name: workout.name,
        });

        return res.json(new WorkoutResource(workout));
    }
}
