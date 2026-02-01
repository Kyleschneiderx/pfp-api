import { jest } from '@jest/globals';
import WorkoutResource from '../../../resources/workout-resource.js';
import Helper from '../../../utils/helper.js';

describe('WorkoutResource', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        Helper.generateAssetUrl = jest.fn((url) => url ? `https://cdn.example.com${url}` : null);
    });

    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            name: 'Morning Routine',
            description: 'Start your day with pelvic floor exercises',
            is_premium: true,
            photo: '/images/morning.jpg',
            status_id: 1,
            status: { id: 1, name: 'Active' },
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };

        const result = new WorkoutResource(resource).toJSON();

        expect(result.id).toBe(1);
        expect(result.name).toBe('Morning Routine');
        expect(result.description).toBe('Start your day with pelvic floor exercises');
        expect(result.is_premium).toBe(true);
        expect(result.status_id).toBe(1);
        expect(result.status).toEqual({ id: 1, name: 'Active' });
    });

    it('returns null status when not present', () => {
        const resource = {
            id: 2,
            name: 'Simple Workout',
            description: 'Basic workout',
            is_premium: false,
            photo: null,
            status_id: null,
            created_at: null,
            updated_at: null,
        };

        const result = new WorkoutResource(resource).toJSON();

        expect(result.status).toBeNull();
    });

    it('returns is_favorite true when user has favorited', () => {
        const resource = {
            id: 3,
            name: 'Favorite Workout',
            user_favorite_workouts: [{ is_favorite: true }],
            photo: null,
        };

        const result = new WorkoutResource(resource).toJSON();

        expect(result.is_favorite).toBe(true);
    });

    it('returns is_favorite false when user has not favorited', () => {
        const resource = {
            id: 4,
            name: 'Not Favorite Workout',
            user_favorite_workouts: [],
            photo: null,
        };

        const result = new WorkoutResource(resource).toJSON();

        expect(result.is_favorite).toBe(false);
    });

    it('returns null workout_exercises when not present', () => {
        const resource = {
            id: 6,
            name: 'Workout without Exercises',
            photo: null,
        };

        const result = new WorkoutResource(resource).toJSON();

        expect(result.workout_exercises).toBeNull();
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, name: 'Workout1', photo: null },
            { id: 2, name: 'Workout2', photo: null },
        ];

        const result = WorkoutResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(1);
        expect(result[1].id).toBe(2);
    });
});
