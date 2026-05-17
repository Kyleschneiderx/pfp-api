import { ROLES, SYSTEM_AUDITS } from '../../constants/index.js';
import ExerciseResource from '../../resources/exercise-resource.js';

export default class ExerciseController {
    constructor({ exerciseService, loggerService, storage, awsStorage }) {
        this.exerciseService = exerciseService;
        this.loggerService = loggerService;
        this.storage = storage;
        this.awsStorage = awsStorage;
    }

    async handleCreateExerciseRoute({ req, res }) {
        const providerId = req.auth.roles.includes(ROLES.PROVIDER) ? req.auth.user_id : null;

        const exercise = await this.exerciseService.createExercise({
            ...req.body,
            ...req.files,
            provider_id: providerId,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_EXERCISE, {
            resource_id: exercise.id,
            resource_type: exercise.constructor.getTableName(),
            name: exercise.name,
        });

        return res.status(201).json(new ExerciseResource(exercise));
    }

    async handleGetExercisesRoute({ req, res }) {
        const list = await this.exerciseService.getExercises({
            auth: req.auth,
            ...req.query,
            include: ['exercise_category'],
        });

        const { data, ...metadata } = list;

        return res.json({
            data: ExerciseResource.collection(data),
            ...metadata,
        });
    }

    async handleGetExerciseRoute({ res, exercise }) {
        await exercise.reload({ include: { association: 'exercise_category' } });

        return res.json(new ExerciseResource(exercise));
    }

    async handleDownloadExerciseVideoRoute({ res, exercise }) {
        const video = await this.awsStorage.read(exercise.video);
        res.setHeader('Content-Disposition', 'inline; filename=exercise.mp4');
        video.pipe(res);
    }

    async handleRemoveExerciseRoute({ req, res, exercise }) {
        await exercise.destroy();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_EXERCISE, {
            resource_id: exercise.id,
            resource_type: exercise.constructor.getTableName(),
            name: exercise.name,
        });

        return res.json({ msg: 'Successfully removed exercise.' });
    }

    async handleUpdateExerciseRoute({ req, res, exercise }) {
        exercise = await this.exerciseService.updateExercise(exercise, {
            ...req.body,
            ...req.files,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_EXERCISE, {
            resource_id: exercise.id,
            resource_type: exercise.constructor.getTableName(),
            name: exercise.name,
        });

        return res.json(new ExerciseResource(exercise));
    }
}
