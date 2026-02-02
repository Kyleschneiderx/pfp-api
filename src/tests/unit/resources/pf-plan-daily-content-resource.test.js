import { jest } from '@jest/globals';
import PfPlanDailyContentResource from '../../../resources/pf-plan-daily-content-resource.js';
import Helper from '../../../utils/helper.js';

describe('PfPlanDailyContentResource', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        Helper.generateAssetUrl = jest.fn((url) => url ? `https://cdn.example.com${url}` : null);
    });

    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            name: 'Kegel Exercise',
            day: 1,
            arrangement: 1,
            exercise_id: 100,
            education_id: null,
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };

        const result = new PfPlanDailyContentResource(resource).toJSON();

        expect(result.id).toBe(1);
        expect(result.name).toBe('Kegel Exercise');
        expect(result.day).toBe(1);
        expect(result.arrangement).toBe(1);
        expect(result.exercise_id).toBe(100);
        expect(result.education_id).toBeNull();
    });

    it('includes exercise with updated sets/reps/hold/rest', () => {
        const resource = {
            id: 2,
            name: 'Exercise Content',
            day: 1,
            arrangement: 1,
            sets: 5,
            reps: 15,
            hold: 10,
            rest: 60,
            exercise_id: 200,
            exercise: {
                id: 200,
                name: 'Custom Exercise',
                sets: 1, // Original value
                reps: 1,
                hold: 1,
                rest: 1,
                photo: null,
                video: null,
            },
        };

        const result = new PfPlanDailyContentResource(resource).toJSON();

        // Exercise should have the content's sets/reps/hold/rest values
        expect(resource.exercise.sets).toBe(5);
        expect(resource.exercise.reps).toBe(15);
        expect(resource.exercise.hold).toBe(10);
        expect(resource.exercise.rest).toBe(60);
        expect(result.exercise).toBeDefined();
    });

    it('returns null exercise when not present', () => {
        const resource = {
            id: 3,
            name: 'Education Only',
            day: 2,
            arrangement: 1,
            exercise_id: null,
            exercise: null,
        };

        const result = new PfPlanDailyContentResource(resource).toJSON();

        expect(result.exercise).toBeNull();
    });

    it('includes education when present', () => {
        const resource = {
            id: 4,
            name: 'Education Content',
            day: 3,
            arrangement: 2,
            education_id: 300,
            education: {
                id: 300,
                name: 'Pelvic Floor Basics',
                photo: null,
                video: null,
            },
        };

        const result = new PfPlanDailyContentResource(resource).toJSON();

        expect(result.education).toBeDefined();
    });

    it('returns content_progress from user progress when present', () => {
        const resource = {
            id: 5,
            name: 'Content with Progress',
            day: 1,
            arrangement: 1,
            user_pf_plan_daily_progress: [
                { is_skip: false, is_fulfilled: true },
            ],
        };

        const result = new PfPlanDailyContentResource(resource).toJSON();

        expect(result.content_progress).toEqual({
            is_skip: false,
            is_fulfilled: true,
        });
    });

    it('returns default content_progress for past days without progress', () => {
        const resource = {
            id: 6,
            name: 'Past Content',
            day: 1,
            arrangement: 1,
            start_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        };

        const result = new PfPlanDailyContentResource(resource).toJSON();

        expect(result.content_progress).toEqual({
            is_skip: false,
            is_fulfilled: false,
        });
    });

    it('returns null content_progress for future days', () => {
        const resource = {
            id: 7,
            name: 'Future Content',
            day: 30,
            arrangement: 1,
            start_at: new Date(), // Started today
        };

        const result = new PfPlanDailyContentResource(resource).toJSON();

        expect(result.content_progress).toBeNull();
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, name: 'Content 1', day: 1, arrangement: 1 },
            { id: 2, name: 'Content 2', day: 1, arrangement: 2 },
        ];

        const result = PfPlanDailyContentResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(1);
        expect(result[1].id).toBe(2);
    });
});
