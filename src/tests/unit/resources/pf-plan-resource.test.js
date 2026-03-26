import { jest } from '@jest/globals';
import PfPlanResource from '../../../resources/pf-plan-resource.js';
import Helper from '../../../utils/helper.js';

describe('PfPlanResource', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        Helper.generateAssetUrl = jest.fn((url) => url ? `https://cdn.example.com${url}` : null);
    });

    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            name: '12-Week Recovery Plan',
            description: 'Comprehensive recovery program',
            content: 'Detailed plan content',
            user_id: null,
            is_custom: false,
            trimester: 2,
            is_premium: true,
            photo: '/images/plan.jpg',
            status_id: 1,
            status: { id: 1, name: 'Active' },
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.id).toBe(1);
        expect(result.name).toBe('12-Week Recovery Plan');
        expect(result.description).toBe('Comprehensive recovery program');
        expect(result.is_custom).toBe(false);
        expect(result.trimester).toBe(2);
        expect(result.is_premium).toBe(true);
        expect(result.status_id).toBe(1);
        expect(result.status).toEqual({ id: 1, name: 'Active' });
    });

    it('exposes media_url and asset URL for media_upload', () => {
        const resource = {
            id: 20,
            name: 'Plan with media',
            photo: '/images/plan.jpg',
            media_url: 'https://video.example.com/clip.mp4',
            media_upload: 'pf-plan-media/file.mp4',
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.media_url).toBe('https://video.example.com/clip.mp4');
        expect(result.media_upload).toBe('https://cdn.example.compf-plan-media/file.mp4');
    });

    it('returns is_selected true when user has selected plan', () => {
        const resource = {
            id: 2,
            name: 'Selected Plan',
            photo: null,
            user_pf_plan: [{ id: 1 }],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.is_selected).toBe(true);
    });

    it('returns is_selected false when plan not selected', () => {
        const resource = {
            id: 3,
            name: 'Not Selected Plan',
            photo: null,
            user_pf_plan: [],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.is_selected).toBe(false);
    });

    it('returns is_favorite true when user has favorited', () => {
        const resource = {
            id: 4,
            name: 'Favorite Plan',
            photo: null,
            user_favorite_pf_plans: [{ is_favorite: true }],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.is_favorite).toBe(true);
    });

    it('returns is_favorite false when not favorited', () => {
        const resource = {
            id: 5,
            name: 'Not Favorite Plan',
            photo: null,
            user_favorite_pf_plans: [],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.is_favorite).toBe(false);
    });

    it('calculates progress percentage correctly', () => {
        const resource = {
            id: 6,
            name: 'Plan with Progress',
            photo: null,
            user_pf_plan_progress: [{ fulfilled: 7, unfulfilled: 3 }],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.user_pf_plan_progress_percentage).toBe(70);
    });

    it('returns 0 progress when no progress data', () => {
        const resource = {
            id: 7,
            name: 'Plan without Progress',
            photo: null,
            user_pf_plan_progress: [],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.user_pf_plan_progress_percentage).toBe(0);
    });

    it('returns 0 progress when fulfilled and unfulfilled are undefined', () => {
        const resource = {
            id: 8,
            name: 'Empty Progress',
            photo: null,
            user_pf_plan_progress: [{}],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.user_pf_plan_progress_percentage).toBe(0);
    });

    it('marks as archived when deleted_at is present', () => {
        const resource = {
            id: 9,
            name: 'Archived Plan',
            photo: null,
            deleted_at: '2024-01-15T00:00:00',
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.is_archived).toBe(true);
    });

    it('marks as not archived when deleted_at is null', () => {
        const resource = {
            id: 10,
            name: 'Active Plan',
            photo: null,
            deleted_at: null,
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.is_archived).toBe(false);
    });

    it('includes categories when present', () => {
        const resource = {
            id: 11,
            name: 'Categorized Plan',
            photo: null,
            categories: [{ id: 1, name: 'Prenatal' }, { id: 2, name: 'Postnatal' }],
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.categories).toBeDefined();
    });

    it('returns null status when not present', () => {
        const resource = {
            id: 12,
            name: 'Plan without Status',
            photo: null,
        };

        const result = new PfPlanResource(resource).toJSON();

        expect(result.status).toBeNull();
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, name: 'Plan1', photo: null },
            { id: 2, name: 'Plan2', photo: null },
        ];

        const result = PfPlanResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(1);
        expect(result[1].id).toBe(2);
    });
});
