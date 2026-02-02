import { jest } from '@jest/globals';
import PfPlanDailyResource from '../../../resources/pf-plan-daily-resource.js';

describe('PfPlanDailyResource', () => {
    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            name: 'Day 1 - Introduction',
            day: 1,
            requires_pfdi_update: false,
            user_survey_question_answers: null,
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };

        const result = new PfPlanDailyResource(resource).toJSON();

        expect(result.id).toBe(1);
        expect(result.name).toBe('Day 1 - Introduction');
        expect(result.day).toBe(1);
        expect(result.requires_pfdi_update).toBe(false);
        expect(result.has_pfdi_answer).toBe(false);
    });

    it('returns null contents when not present', () => {
        const resource = {
            id: 2,
            name: 'Day 2',
            day: 2,
        };

        const result = new PfPlanDailyResource(resource).toJSON();

        expect(result.contents).toBeNull();
    });

    it('returns day_progress from user_pf_plan_progress when present', () => {
        const resource = {
            id: 3,
            name: 'Day 3',
            day: 3,
            user_pf_plan_progress: {
                has_skip: true,
                is_fulfilled: false,
            },
        };

        const result = new PfPlanDailyResource(resource).toJSON();

        expect(result.day_progress).toEqual({
            has_skip: true,
            is_fulfilled: false,
        });
    });

    it('returns default day_progress for past days without progress', () => {
        const resource = {
            id: 4,
            name: 'Day 1',
            day: 1,
            start_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        };

        const result = new PfPlanDailyResource(resource).toJSON();

        expect(result.day_progress).toEqual({
            has_skip: false,
            is_fulfilled: false,
        });
    });

    it('returns null day_progress for future days', () => {
        const resource = {
            id: 5,
            name: 'Day 30',
            day: 30,
            start_at: new Date(), // Started today
        };

        const result = new PfPlanDailyResource(resource).toJSON();

        expect(result.day_progress).toBeNull();
    });

    it('sets has_pfdi_answer to true when user_survey_question_answers exists', () => {
        const resource = {
            id: 6,
            name: 'Day 6',
            day: 6,
            user_survey_question_answers: { some: 'data' },
        };

        const result = new PfPlanDailyResource(resource).toJSON();

        expect(result.has_pfdi_answer).toBe(true);
    });

    it('sets requires_pfdi_update correctly', () => {
        const resource = {
            id: 7,
            name: 'Day 7',
            day: 7,
            requires_pfdi_update: true,
        };

        const result = new PfPlanDailyResource(resource).toJSON();

        expect(result.requires_pfdi_update).toBe(true);
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, name: 'Day 1', day: 1 },
            { id: 2, name: 'Day 2', day: 2 },
        ];

        const result = PfPlanDailyResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(1);
        expect(result[1].id).toBe(2);
    });
});
