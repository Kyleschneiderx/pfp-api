import BladderDiaryResource from '../../../resources/bladder-diary-resource.js';

describe('BladderDiaryResource', () => {
    it('transforms resource to JSON', () => {
        const resource = {
            id: 1,
            user_id: 10,
            diary_date: '2024-01-15',
            time_slots: [{ time: '09:00', trips_to_bathroom: 2 }],
            pads_used: 1,
            diapers_used: 0,
            created_at: '2024-01-15T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };
        const result = new BladderDiaryResource(resource).toJSON();
        expect(result).toEqual({
            id: 1,
            user_id: 10,
            diary_date: '2024-01-15',
            time_slots: [{ time: '09:00', trips_to_bathroom: 2 }],
            pads_used: 1,
            diapers_used: 0,
            created_at: '2024-01-15T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        });
    });
    it('parses time_slots from JSON string', () => {
        const resource = {
            id: 2,
            user_id: 10,
            diary_date: '2024-01-16',
            time_slots: '[{"time":"10:00"}]',
            pads_used: null,
            diapers_used: null,
            created_at: null,
            updated_at: null,
        };
        const result = new BladderDiaryResource(resource).toJSON();
        expect(result.time_slots).toEqual([{ time: '10:00' }]);
    });
    it('returns empty array for invalid time_slots string', () => {
        const resource = {
            id: 3,
            user_id: 10,
            diary_date: '2024-01-17',
            time_slots: 'invalid-json',
            pads_used: 0,
            diapers_used: 0,
            created_at: null,
            updated_at: null,
        };
        const result = new BladderDiaryResource(resource).toJSON();
        expect(result.time_slots).toEqual([]);
    });
    it('defaults pads_used and diapers_used to 0', () => {
        const resource = {
            id: 4,
            user_id: 10,
            diary_date: '2024-01-18',
            time_slots: [],
            created_at: null,
            updated_at: null,
        };
        const result = new BladderDiaryResource(resource).toJSON();
        expect(result.pads_used).toBe(0);
        expect(result.diapers_used).toBe(0);
    });
});
