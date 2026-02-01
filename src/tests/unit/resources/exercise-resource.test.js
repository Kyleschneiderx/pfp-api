import { jest } from '@jest/globals';
import ExerciseResource from '../../../resources/exercise-resource.js';
import Helper from '../../../utils/helper.js';

describe('ExerciseResource', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // Mock Helper.generateAssetUrl directly
        Helper.generateAssetUrl = jest.fn((url) => url ? `https://cdn.example.com${url}` : null);
    });

    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            name: 'Kegel Exercise',
            sets: 3,
            reps: 10,
            hold: 5,
            rest: 30,
            category_id: 2,
            description: 'Basic pelvic floor exercise',
            how_to: 'Squeeze and hold',
            photo: '/images/kegel.jpg',
            video: '/videos/kegel.mp4',
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };

        const result = new ExerciseResource(resource).toJSON();

        expect(result.id).toBe(1);
        expect(result.name).toBe('Kegel Exercise');
        expect(result.sets).toBe(3);
        expect(result.reps).toBe(10);
        expect(result.hold).toBe(5);
        expect(result.rest).toBe(30);
        expect(result.category_id).toBe(2);
        expect(result.description).toBe('Basic pelvic floor exercise');
        expect(result.how_to).toBe('Squeeze and hold');
    });

    it('defaults hold to 0 when null', () => {
        const resource = {
            id: 2,
            name: 'Quick Exercise',
            sets: 1,
            reps: 5,
            hold: null,
            rest: 10,
            category_id: 1,
            photo: null,
            video: null,
        };

        const result = new ExerciseResource(resource).toJSON();

        expect(result.hold).toBe(0);
    });

    it('includes exercise_category when present', () => {
        const resource = {
            id: 3,
            name: 'Exercise with Category',
            sets: 2,
            reps: 8,
            hold: 3,
            rest: 20,
            category_id: 5,
            exercise_category: { id: 5, name: 'Strength' },
            photo: null,
            video: null,
        };

        const result = new ExerciseResource(resource).toJSON();

        expect(result.exercise_category).toBeDefined();
    });

    it('handles missing exercise_category', () => {
        const resource = {
            id: 4,
            name: 'Exercise without Category',
            sets: 1,
            reps: 10,
            hold: 0,
            rest: 15,
            category_id: null,
            photo: null,
            video: null,
        };

        const result = new ExerciseResource(resource).toJSON();

        expect(result.exercise_category).toBeFalsy();
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, name: 'Ex1', sets: 1, reps: 1, hold: 0, rest: 0 },
            { id: 2, name: 'Ex2', sets: 2, reps: 2, hold: 0, rest: 0 },
        ];

        const result = ExerciseResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(1);
        expect(result[1].id).toBe(2);
    });
});
