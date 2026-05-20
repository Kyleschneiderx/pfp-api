import { Op, Sequelize } from 'sequelize';
import {
    ADMIN_ACCOUNT_TYPE_ID,
    WORKOUT_PHOTO_PATH,
    ASSET_URL,
    S3_OBJECT_URL,
    PUBLISHED_WORKOUT_STATUS_ID,
    FAVORITE_WORKOUT_STATUS,
    NOTIFICATIONS,
    DRAFT_WORKOUT_STATUS_ID,
    CONTENT_PHOTO_WIDTH,
    CONTENT_PHOTO_HEIGHT,
} from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class WorkoutService {
    constructor({ logger, database, helper, storage, notificationService, file, queryBuilder, customFilter }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.storage = storage;
        this.notificationService = notificationService;
        this.file = file;
        this.queryBuilder = queryBuilder;
        this.customFilter = customFilter;
    }

    /**
     * Create workout
     * @param {object} data
     * @param {string} data.name Workout name
     * @param {string} data.description Workout description
     * @param {number} data.status_id Workout status id
     * @param {object} data.photo Workout photo
     * @param {boolean} data.is_premium Workout premium indicator
     * @param {object[]=} data.exercises Workout exercises
     * @param {number} data.exercises[].exercise_id Workout exercise name
     * @param {number} data.exercises[].sets Workout exercise number of sets
     * @param {number} data.exercises[].reps Workout exercise number of reps
     * @param {number} data.exercises[].hold Workout exercise hold time
     * @returns {Promise<Workouts>} Workouts model instance
     * @throws {InternalServerError} If failed to create workout
     */
    async create(data) {
        const t = await this.database.transaction();

        try {
            const { exercises, ...details } = data;

            const workout = await this.database.models.Workouts.create(
                {
                    ...details,
                    photo: JSON.stringify(details.photo),
                },
                { transaction: t },
            );

            if (exercises) {
                let arrangement = 0;
                await this.database.models.WorkoutExercises.bulkCreate(
                    exercises.map((exercise) => {
                        arrangement += 1;

                        return {
                            workout_id: workout.id,
                            exercise_id: exercise.exercise_id,
                            sets: exercise.sets,
                            reps: exercise.reps,
                            hold: exercise.hold,
                            rest: exercise.rest,
                            arrangement: arrangement,
                        };
                    }),
                    {
                        transaction: t,
                    },
                );
            }

            if (workout.status_id === PUBLISHED_WORKOUT_STATUS_ID) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_WORKOUT,
                    reference: JSON.stringify({ id: String(workout.id), name: workout.name }),
                });
            }

            await t.commit();

            return workout;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to create workout.', error);

            throw new exceptions.InternalServerError('Failed to create workout', error);
        }
    }

    /**
     * Update workout
     *
     * @param {Workouts} workout Workout instance
     * @param {object} data
     * @param {string=} data.name Workout name
     * @param {string=} data.description Workout description
     * @param {object=} data.photo Workout photo
     * @param {number=} data.status_id Workout status id
     * @param {boolean=} data.is_premium Workout premium indicator
     * @param {object[]=} data.exercises Workout exercises
     * @param {number} data.exercises[].exercise_id Workout exercise name
     * @param {number} data.exercises[].sets Workout exercise number of sets
     * @param {number} data.exercises[].reps Workout exercise number of reps
     * @param {number} data.exercises[].hold Workout exercise hold time
     * @returns {Promise<Workouts>} Workouts model instance
     * @throws {InternalServerError} If failed to update exercise
     */
    async update(workout, data) {
        await workout.reload({ include: [{ association: 'workout_exercises' }] });

        const t = await this.database.transaction();
        try {
            const oldStatus = workout.status_id;

            const { exercises, ...details } = data;

            workout.set({
                ...details,
                photo: details.photo ? JSON.stringify(details.photo) : workout.photo,
            });

            await workout.save({ transaction: t });

            if (exercises) {
                let arrangement = 0;

                const toRemove = [];

                const toUpdate = exercises.map((exercise) => Number(exercise.workout_exercise_id));

                workout.workout_exercises.forEach((workoutExercise) => {
                    if (!toUpdate.includes(workoutExercise.id)) {
                        toRemove.push(workoutExercise.id);
                    }
                });

                await Promise.all([
                    this.database.models.WorkoutExercises.destroy({ where: { id: toRemove }, transaction: t }),
                    ...exercises.map(async (exercise) => {
                        arrangement += 1;

                        return this.database.models.WorkoutExercises.upsert(
                            {
                                id: exercise.workout_exercise_id,
                                workout_id: workout.id,
                                exercise_id: exercise.exercise_id,
                                sets: exercise.sets,
                                reps: exercise.reps,
                                hold: exercise.hold,
                                rest: exercise.rest,
                                arrangement: arrangement,
                            },
                            {
                                transaction: t,
                            },
                        );
                    }),
                ]);
            }

            if (oldStatus === DRAFT_WORKOUT_STATUS_ID && data.status_id === PUBLISHED_WORKOUT_STATUS_ID) {
                this.notificationService.createNotification({
                    userId: undefined,
                    descriptionId: NOTIFICATIONS.NEW_WORKOUT,
                    reference: JSON.stringify({ id: String(workout.id), name: workout.name }),
                });
            }

            await t.commit();

            delete workout.workout_exercises;

            return workout;
        } catch (error) {
            await t.rollback();

            this.logger.error('Failed to update workout.', error);

            throw new exceptions.InternalServerError('Failed to update workout', error);
        }
    }

    /**
     * Get list of workouts
     *
     * @param {object} filter
     * @param {object} filter.auth Authenticated payload
     * @param {string=} filter.id Workout id
     * @param {string=} filter.name Workout name
     * @param {string=} filter.status_id Workout status id
     * @param {object=} filter.favorite
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.page_items Number of items return per page
     * @returns {Promise<{
     * data: Workouts[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Workouts isntance and pagination details
     * @throws {InternalServerError} If failed to get workouts
     * @throws {NotFoundError} If no records found
     */
    async list(filter) {
        const builder = this.queryBuilder.init(filter);
        try {
            const list = builder.paginateResult(
                await this.database.models.Workouts.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    ...builder.allowedInclude([
                        'status',
                        [
                            'user_favorite_workouts',
                            () => ({
                                where: {
                                    user_id: filter.auth.user_id,
                                    ...(filter.favorite ? { is_favorite: filter.favorite } : {}),
                                },
                                required: !!filter.favorite,
                            }),
                        ],
                    ]),
                    where: {
                        ...builder.allowedFilter('id'),
                        ...builder.allowedFilter('status_id'),
                        ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                        ...this.customFilter.providerScope(filter.auth),
                        ...(filter.is_own !== undefined ? { provider_id: filter.is_own ? { [Op.ne]: null } : null } : {}),
                        ...(filter.where ?? {}),
                    },
                    ...builder.allowedSort(['id', 'name', 'is_premium']),
                    ...builder.allowedPaginate(),
                }),
            );

            if (!list.data.length) throw new exceptions.NotFound('No records found.');

            return list;
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get workouts', error);
        }
    }

    /**
     * Remove workout
     *
     * @param {Workouts} workout Workout instance
     * @returns {boolean}
     * @throws {InternalServerError} If failed to remove workout
     */
    async remove(workout) {
        try {
            await workout.destroy();

            await this.database.models.WorkoutExercises.destroy({ where: { workout_id: workout.id } });

            return await workout.destroy();
        } catch (error) {
            this.logger.error('Failed to remove workout', error);

            throw new exceptions.InternalServerError('Failed to remove workout', error);
        }
    }

    /**
     * Check if workout exist using id
     *
     * @param {number} id Workout id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check workout by id
     */
    async isWorkoutExistById(id) {
        try {
            return Boolean(await this.database.models.Workouts.count({ where: { id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check workout', error);
        }
    }

    /**
     * Check if published workout exist using id
     *
     * @param {number} id Workout id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check workout by id
     */
    async isPublishedWorkoutExistById(id) {
        try {
            return Boolean(await this.database.models.Workouts.count({ where: { id: id, status_id: PUBLISHED_WORKOUT_STATUS_ID } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check published workout', error);
        }
    }

    /**
     * Update user workout favorite status
     *
     * @param {number} userId User account id
     * @param {number} workoutId Workout id
     * @param {boolean} favoriteStatus Workout favorite status
     * @throws {InternalServerError} If failed to update favorite workouts
     * @returns {Promise<UserFavoriteWorkouts>} UserFavoriteWorkouts instance
     */
    async updateUserFavoriteWorkouts(userId, workoutId, favoriteStatus) {
        try {
            const [userWorkoutFavorite, createdUserWorkoutFavorite] = await this.database.models.UserFavoriteWorkouts.findOrCreate({
                where: {
                    user_id: userId,
                    workout_id: workoutId,
                },
                defaults: {
                    user_id: userId,
                    workout_id: workoutId,
                    is_favorite: favoriteStatus,
                },
            });

            if (userWorkoutFavorite) {
                userWorkoutFavorite.is_favorite = favoriteStatus;

                await userWorkoutFavorite.save();
            }

            return userWorkoutFavorite ?? createdUserWorkoutFavorite;
        } catch (error) {
            this.logger.error('Failed to update favorite workouts.', error);

            throw new exceptions.InternalServerError('Failed to update favorite workouts.', error);
        }
    }

    /**
     *
     * @param {number} id Workout id
     * @throws {InternalServerError} If failed to check workout has exercises
     * @returns {Promise<boolean>}
     */
    async hasExercises(id) {
        try {
            return Boolean(await this.database.models.WorkoutExercises.count({ where: { workout_id: id } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check workout has exercises', error);
        }
    }

    /**
     * Check if favorite workout exist using id
     *
     * @param {number} id Workout id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check favorite workout by id
     */
    async isFavoriteWorkoutExistById(id, userId) {
        try {
            return Boolean(
                await this.database.models.UserFavoriteWorkouts.count({
                    where: { workout_id: id, is_favorite: FAVORITE_WORKOUT_STATUS, user_id: userId },
                }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check favorite workout', error);
        }
    }

    /**
     * Check if workout exist using name
     *
     * @param {string} name Workout name
     * @param {number=} id Workout id to be exempt
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check workout by name
     */
    async isWorkoutNameExist(name, id) {
        try {
            return Boolean(await this.database.models.Workouts.count({ where: { name: name, ...(id && { id: { [Sequelize.Op.ne]: id } }) } }));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check workout', error);
        }
    }

    /**
     * Check workout exercise exist by id
     *
     * @param {number} workoutId Workout exercise id
     * @param {number} id Workout id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check workout exercise
     */
    async isWorkoutExerciseExistById(id, workoutId) {
        try {
            return Boolean(await this.database.models.WorkoutExercises.count({ where: { id: id, ...(workoutId && { workout_id: workoutId }) } }));
        } catch (error) {
            this.logger.error('Failed to check workout exercise', error);

            throw new exceptions.InternalServerError('Failed to check workout exercise', error);
        }
    }

    /**
     * Get workout exercise
     *
     * @param {number} workoutId Workout id
     * @param {number} id Workout exercise id
     * @returns {Promise<WorkoutExercises>} WorkoutExercises instance
     * @throws {InternalServerError} If failed to get workout exercise
     */
    async getWorkoutExerciseById(workoutId, id) {
        try {
            return this.database.models.WorkoutExercises.findOne({ where: { id: id, workout_id: workoutId } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get workout exercise', error);
        }
    }

    /**
     * Check if workout is associated with PF plan
     *
     * @param {number} id Workout id
     * @returns {Promise<boolean>}
     * @throws {InternalServerError} If failed to check workout association with PF plan
     */
    async isWorkoutAssociatedWithPfPlan(id) {
        try {
            return Boolean(await this.database.models.PfPlanDailyContents.count({ where: { workout_id: id } }));
        } catch (error) {
            this.logger.error('Failed to check workout association with PF plan', error);

            throw new exceptions.InternalServerError('Failed to check workout association with PF plan', error);
        }
    }
}
