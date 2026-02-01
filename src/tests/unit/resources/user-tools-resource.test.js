import UserToolsResource from '../../../resources/user-tools-resource.js';

describe('UserToolsResource', () => {
    it('transforms resource to JSON with all fields', () => {
        const resource = {
            user_id: 123,
            bladder_diary_enabled: true,
            bowel_diary_enabled: false,
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };

        const result = new UserToolsResource(resource).toJSON();

        expect(result).toEqual({
            user_id: 123,
            bladder_diary_enabled: true,
            bowel_diary_enabled: false,
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        });
    });

    it('defaults bladder_diary_enabled to false when null', () => {
        const resource = {
            user_id: 456,
            bladder_diary_enabled: null,
            bowel_diary_enabled: true,
            created_at: null,
            updated_at: null,
        };

        const result = new UserToolsResource(resource).toJSON();

        expect(result.bladder_diary_enabled).toBe(false);
    });

    it('defaults bowel_diary_enabled to false when null', () => {
        const resource = {
            user_id: 789,
            bladder_diary_enabled: true,
            bowel_diary_enabled: null,
            created_at: null,
            updated_at: null,
        };

        const result = new UserToolsResource(resource).toJSON();

        expect(result.bowel_diary_enabled).toBe(false);
    });

    it('defaults both diary fields to false when undefined', () => {
        const resource = {
            user_id: 100,
            created_at: null,
            updated_at: null,
        };

        const result = new UserToolsResource(resource).toJSON();

        expect(result.bladder_diary_enabled).toBe(false);
        expect(result.bowel_diary_enabled).toBe(false);
    });

    it('creates collection of resources', () => {
        const resources = [
            { user_id: 1, bladder_diary_enabled: true, bowel_diary_enabled: true },
            { user_id: 2, bladder_diary_enabled: false, bowel_diary_enabled: false },
        ];

        const result = UserToolsResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].user_id).toBe(1);
        expect(result[1].user_id).toBe(2);
    });
});
