import { PUBLISHED_WORKOUT_STATUS_ID, FAVORITE_WORKOUT_STATUS, UNFAVORITE_WORKOUT_STATUS, SYSTEM_AUDITS } from '../constants/index.js';
import WorkoutResource from '../resources/workout-resource.js';

export default class WorkoutController {
    constructor({ workoutService, userService, loggerService }) {
        this.workoutService = workoutService;
        this.userService = userService;
        this.loggerService = loggerService;
    }

    async handleGetWorkoutsRoute({ req, res }) {
        const list = await this.workoutService.list({
            auth: req.auth,
            ...req.query,
            status_id: PUBLISHED_WORKOUT_STATUS_ID,
            include: ['status', 'user_favorite_workouts'],
        });

        const { data, ...metadata } = list;

        return res.json({ data: WorkoutResource.collection(data), ...metadata });
    }

    async handleGetWorkoutRoute({ req, res, workout }) {
        await workout.reload({
            include: [
                { association: 'status' },
                { association: 'user_favorite_workouts', where: { user_id: req.auth.user_id }, required: false },
                { association: 'workout_exercises', include: [{ association: 'exercise', include: [{ association: 'exercise_category' }] }] },
            ],
            order: [
                ['workout_exercises', 'arrangement', 'ASC'],
                ['workout_exercises', 'id', 'ASC'],
            ],
        });

        return res.json(new WorkoutResource(workout));
    }

    async handleAddFavoriteWorkoutRoute({ req, res, workout }) {
        const userWorkoutFavorite = await this.workoutService.updateUserFavoriteWorkouts(req.auth.user_id, workout.id, FAVORITE_WORKOUT_STATUS);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.ADD_FAVORITE_WORKOUT, {
            resource_id: userWorkoutFavorite.id,
            resource_type: userWorkoutFavorite.constructor.getTableName(),
            name: workout.name,
        });

        return res.json(userWorkoutFavorite);
    }

    async handleRemoveFavoriteWorkoutRoute({ req, res, workout }) {
        const userWorkoutFavorite = await this.workoutService.updateUserFavoriteWorkouts(req.auth.user_id, workout.id, UNFAVORITE_WORKOUT_STATUS);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_FAVORITE_WORKOUT, {
            resource_id: userWorkoutFavorite.id,
            resource_type: userWorkoutFavorite.constructor.getTableName(),
            name: workout.name,
        });

        return res.json({ msg: 'Successfully removed workout to favorites.' });
    }

    async handleGetFavoriteWorkoutsRoute({ req, res }) {
        const list = await this.workoutService.list({
            auth: req.auth,
            ...req.query,
            include: ['status', 'user_favorite_workouts'],
            status_id: PUBLISHED_WORKOUT_STATUS_ID,
            favorite: true,
        });

        const { data, ...metadata } = list;

        return res.json({ data: WorkoutResource.collection(data), ...metadata });
    }
}
