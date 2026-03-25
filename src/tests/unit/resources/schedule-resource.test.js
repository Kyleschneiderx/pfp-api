import { jest } from '@jest/globals';
import ScheduleResource from '../../../resources/schedule-resource.js';

describe('ScheduleResource', () => {
    describe('toJSON', () => {
        it('normalizes date_start and date_end to the current calendar year', () => {
            jest.useFakeTimers();
            jest.setSystemTime(new Date('2026-06-01T12:00:00Z'));

            const resource = {
                id: 1,
                user_id: 2,
                user_profile: null,
                description: 'x',
                timezone: 'UTC',
                availabilities: [],
                is_active: true,
                date_start: '2019-03-15',
                date_end: '2019-04-01',
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-02T00:00:00Z',
            };

            const json = new ScheduleResource(resource).toJSON();

            expect(json.date_start).toBe('2026-03-15');
            expect(json.date_end).toBe('2026-04-01');

            jest.useRealTimers();
        });

        it('returns null dates when year-round', () => {
            const resource = {
                id: 1,
                user_id: 2,
                user_profile: null,
                description: 'x',
                timezone: 'UTC',
                availabilities: [],
                is_active: true,
                date_start: null,
                date_end: null,
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-02T00:00:00Z',
            };

            const json = new ScheduleResource(resource).toJSON();

            expect(json.date_start).toBe(null);
            expect(json.date_end).toBe(null);
        });
    });
});
