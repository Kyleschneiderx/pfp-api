import BowelDiaryResource from '../../../resources/bowel-diary-resource.js';

describe('BowelDiaryResource', () => {
    it('transforms resource to JSON', () => {
        const resource = {
            id: 1,
            user_id: 10,
            diary_date: '2024-01-15',
            woke_up_at: '07:00',
            went_to_sleep_at: '22:00',
            time_slots: [{ time: '09:00', bowel_movement: true }],
            created_at: '2024-01-15T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };
        const result = new BowelDiaryResource(resource).toJSON();
        expect(result).toEqual({
            id: 1,
            user_id: 10,
            diary_date: '2024-01-15',
            woke_up_at: '07:00',
            went_to_sleep_at: '22:00',
            time_slots: [{ time: '09:00', bowel_movement: true }],
            created_at: '2024-01-15T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        });
    });
    it('defaults woke_up_at and went_to_sleep_at to null', () => {
        const resource = {
            id: 2,
            user_id: 10,
            diary_date: '2024-01-16',
            time_slots: [],
            created_at: null,
            updated_at: null,
        };
        const result = new BowelDiaryResource(resource).toJSON();
        expect(result.woke_up_at).toBe(null);
        expect(result.went_to_sleep_at).toBe(null);
    });
    it('parses time_slots from JSON string', () => {
        const resource = {
            id: 3,
            user_id: 10,
            diary_date: '2024-01-17',
            time_slots: '[{"time":"09:00","bowel_movement":true}]',
            created_at: null,
            updated_at: null,
        };
        const result = new BowelDiaryResource(resource).toJSON();
        expect(result.time_slots).toEqual([{ time: '09:00', bowel_movement: true }]);
    });
    it('returns empty array when time_slots string is invalid JSON', () => {
        const resource = {
            id: 4,
            user_id: 10,
            diary_date: '2024-01-18',
            time_slots: 'invalid-json',
            created_at: null,
            updated_at: null,
        };
        const result = new BowelDiaryResource(resource).toJSON();
        expect(result.time_slots).toEqual([]);
    });
    it('returns empty array when time_slots is neither array nor string', () => {
        const resource = {
            id: 5,
            user_id: 10,
            diary_date: '2024-01-19',
            time_slots: {},
            created_at: null,
            updated_at: null,
        };
        const result = new BowelDiaryResource(resource).toJSON();
        expect(result.time_slots).toEqual([]);
    });
});
