import { jest } from '@jest/globals';
import MeetingResource from '../../../resources/meeting-resource.js';
import Helper from '../../../utils/helper.js';

jest.spyOn(Helper, 'generatePublicAssetUrl');

describe('MeetingResource', () => {
    beforeEach(() => {
        Helper.generatePublicAssetUrl.mockImplementation((url) => (url ? `https://cdn.example.com/${url}` : null));
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('toJSON', () => {
        it('returns meeting data with all scalar fields', () => {
            const resource = {
                id: 1,
                user_id: 10,
                schedule_id: 2,
                slug: 'meeting-slug',
                duration: 30,
                timezone: 'America/New_York',
                stripe_price_id: 'price_1',
                stripe_coupon_id: null,
                benefit_id: 3,
                has_patient_entered: true,
                transaction_id: 'tx_1',
                transcription: null,
                transcription_pending: false,
                soap_notes: null,
                cancel_note: null,
                status_id: 1,
                starts_at: '2024-01-15T10:00:00Z',
                ends_at: '2024-01-15T10:30:00Z',
                canceled_at: null,
                completed_at: null,
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-02T00:00:00Z',
            };

            const meeting = new MeetingResource(resource);
            const result = meeting.toJSON();

            expect(result.id).toBe(1);
            expect(result.user_id).toBe(10);
            expect(result.schedule_id).toBe(2);
            expect(result.slug).toBe('meeting-slug');
            expect(result.duration).toBe(30);
            expect(result.timezone).toBe('America/New_York');
            expect(result.stripe_price_id).toBe('price_1');
            expect(result.has_patient_entered).toBe(true);
            expect(result.transaction_id).toBe('tx_1');
            expect(result.transcription_pending).toBe(false);
            expect(result.status_id).toBe(1);
            expect(result.starts_at).toBe('2024-01-15T10:00:00Z');
            expect(result.ends_at).toBe('2024-01-15T10:30:00Z');
            expect(result.created_at).toBe('2024-01-01T00:00:00Z');
            expect(result.updated_at).toBe('2024-01-02T00:00:00Z');
        });

        it('includes user_profile when present', () => {
            const resource = {
                id: 1,
                user_id: 10,
                user_profile: { id: 5, name: 'Dr. Smith', photo: 'profile.jpg' },
                schedule_id: null,
                schedule: null,
                status: null,
            };

            const meeting = new MeetingResource(resource);
            const result = meeting.toJSON();
            const serialized = JSON.parse(JSON.stringify(result));

            expect(serialized.user_profile).toBeDefined();
            expect(serialized.user_profile.id).toBe(5);
            expect(serialized.user_profile.name).toBe('Dr. Smith');
            expect(Helper.generatePublicAssetUrl).toHaveBeenCalledWith('profile.jpg');
        });

        it('returns null for user_profile when absent', () => {
            const resource = {
                id: 1,
                user_id: 10,
                user_profile: null,
                schedule_id: null,
                schedule: null,
                status: null,
            };

            const meeting = new MeetingResource(resource);
            const result = meeting.toJSON();

            expect(result.user_profile).toBeNull();
        });

        it('includes schedule when present', () => {
            const resource = {
                id: 1,
                user_id: 10,
                user_profile: null,
                schedule_id: 2,
                schedule: { id: 2, timezone: 'UTC', user_id: 10 },
                status: null,
            };

            const meeting = new MeetingResource(resource);
            const result = meeting.toJSON();
            const serialized = JSON.parse(JSON.stringify(result));

            expect(serialized.schedule).toBeDefined();
            expect(serialized.schedule.id).toBe(2);
            expect(serialized.schedule.timezone).toBe('UTC');
        });

        it('returns null for schedule when absent', () => {
            const resource = {
                id: 1,
                user_id: 10,
                schedule_id: null,
                schedule: null,
                status: null,
            };

            const meeting = new MeetingResource(resource);
            const result = meeting.toJSON();

            expect(result.schedule).toBeNull();
        });

        it('includes status when present', () => {
            const resource = {
                id: 1,
                user_id: 10,
                schedule_id: null,
                schedule: null,
                status_id: 1,
                status: { id: 1, value: 'scheduled' },
            };

            const meeting = new MeetingResource(resource);
            const result = meeting.toJSON();

            expect(result.status).toEqual({ id: 1, value: 'scheduled' });
        });

        it('returns null for status when absent', () => {
            const resource = {
                id: 1,
                user_id: 10,
                schedule_id: null,
                schedule: null,
                status: null,
            };

            const meeting = new MeetingResource(resource);
            const result = meeting.toJSON();

            expect(result.status).toBeNull();
        });
    });

    describe('collection', () => {
        it('maps array of meetings to JSON', () => {
            const resources = [
                { id: 1, user_id: 10, schedule_id: null, schedule: null, status: null },
                { id: 2, user_id: 20, schedule_id: null, schedule: null, status: null },
            ];

            const result = MeetingResource.collection(resources);

            expect(result).toHaveLength(2);
            expect(result[0].id).toBe(1);
            expect(result[0].user_id).toBe(10);
            expect(result[1].id).toBe(2);
            expect(result[1].user_id).toBe(20);
        });

        it('returns empty array for null input', () => {
            expect(MeetingResource.collection(null)).toEqual([]);
        });
    });
});
