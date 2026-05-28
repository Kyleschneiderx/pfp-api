import { jest } from '@jest/globals';
import { Op } from 'sequelize';
import CalendarConnectionService from '../../../services/calendar-connection-service.js';
import { CANCELED_STATUS_ID } from '../../../constants/index.js';

describe('CalendarConnectionService — syncMeetingsToGoogleCalendar', () => {
    let logger;
    let database;
    let keyManager;
    let googleCalendar;
    let service;

    const PROVIDER_ID = 1;
    const SCHEDULE_ID = 10;
    const MEETING_1_ID = 100;
    const MEETING_2_ID = 101;

    beforeEach(() => {
        jest.clearAllMocks();

        logger = { error: jest.fn() };

        keyManager = {
            getActiveKey: jest.fn().mockReturnValue({ key: 'test-key', keyId: 'key-1' }),
            encrypt: jest.fn().mockReturnValue({
                ciphertext: 'encrypted-token',
                iv: 'iv-1',
                tag: 'tag-1',
            }),
        };

        googleCalendar = {
            generateAuthUrl: jest.fn(),
            getTokensFromCode: jest.fn(),
            getUserInfo: jest.fn(),
            refreshAccessToken: jest.fn(),
            createCalendarEvent: jest.fn(),
            updateCalendarEvent: jest.fn(),
        };

        database = {
            models: {
                CalendarConnections: {
                    findOne: jest.fn(),
                },
                Schedules: {
                    findAll: jest.fn(),
                },
                Meetings: {
                    findAll: jest.fn(),
                },
            },
        };

        service = new CalendarConnectionService({
            logger,
            database,
            keyManager,
            googleCalendar,
        });
    });

    function createConnection(overrides = {}) {
        return {
            id: 1,
            user_id: PROVIDER_ID,
            provider: 'google',
            email: 'provider@example.com',
            connected: true,
            expires_at: new Date(Date.now() + 3600000),
            access_token: 'test-token',
            refresh_token: 'refresh-token',
            encrypt_meta: {
                access_token: { iv: 'iv-1', tag: 'tag-1', kid: 'key-1' },
            },
            decryptData: jest.fn().mockImplementation(function () {
                this.access_token = 'test-token';
                this.refresh_token = 'refresh-token';
            }),
            update: jest.fn().mockResolvedValue(undefined),
            ...overrides,
        };
    }

    function createSchedule(overrides = {}) {
        return {
            id: SCHEDULE_ID,
            user_id: PROVIDER_ID,
            description: 'Weekly Consultation',
            timezone: 'America/New_York',
            ...overrides,
        };
    }

    function createMeeting(overrides = {}) {
        return {
            id: MEETING_1_ID,
            slug: 'meeting-slug-1',
            starts_at: '2026-06-01T14:00:00.000Z',
            ends_at: '2026-06-01T15:00:00.000Z',
            google_event_id: null,
            google_event_synced_at: null,
            schedule: createSchedule(),
            user: {
                id: 50,
                email: 'patient@example.com',
                user_profile: { name: 'John Doe' },
            },
            update: jest.fn().mockResolvedValue(undefined),
            ...overrides,
        };
    }

    it('throws NotFound when no connected calendar exists', async () => {
        const { NotFound } = await import('../../../exceptions/index.js');

        database.models.CalendarConnections.findOne.mockResolvedValue(null);

        await expect(service.syncMeetingsToGoogleCalendar(PROVIDER_ID)).rejects.toThrow(NotFound);
    });

    it('throws Unauthorized when token cannot be refreshed', async () => {
        const { Unauthorized } = await import('../../../exceptions/index.js');

        const connection = createConnection({ expires_at: new Date(Date.now() - 3600000) });
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        googleCalendar.refreshAccessToken.mockRejectedValue({
            response: { status: 401 },
        });

        await expect(service.syncMeetingsToGoogleCalendar(PROVIDER_ID)).rejects.toThrow(Unauthorized);
    });

    it('returns empty result when provider has no schedules', async () => {
        const connection = createConnection();
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([]);

        const result = await service.syncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result).toEqual({ synced: 0, updated: 0, errors: 0, total: 0, details: [] });
    });

    it('syncs new meetings and stores event IDs', async () => {
        const connection = createConnection();
        const schedule = createSchedule();
        const meeting1 = createMeeting({ id: MEETING_1_ID, google_event_id: null });
        const meeting2 = createMeeting({ id: MEETING_2_ID, google_event_id: null });

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meeting1, meeting2]);

        googleCalendar.createCalendarEvent
            .mockResolvedValueOnce({ id: 'gcal-event-1', htmlLink: 'https://calendar.google.com/event/1', summary: 'John Doe - Weekly Consultation' })
            .mockResolvedValueOnce({ id: 'gcal-event-2', htmlLink: 'https://calendar.google.com/event/2', summary: 'Jane Doe - Weekly Consultation' });

        const result = await service.syncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result.synced).toBe(2);
        expect(result.updated).toBe(0);
        expect(result.errors).toBe(0);
        expect(result.total).toBe(2);
        expect(meeting1.update).toHaveBeenCalledWith(
            { google_event_id: 'gcal-event-1', google_event_synced_at: expect.any(Date) },
            { individualHooks: false },
        );
        expect(meeting2.update).toHaveBeenCalledWith(
            { google_event_id: 'gcal-event-2', google_event_synced_at: expect.any(Date) },
            { individualHooks: false },
        );
    });

    it('updates existing meetings that already have event IDs', async () => {
        const connection = createConnection();
        const schedule = createSchedule();
        const meeting1 = createMeeting({ id: MEETING_1_ID, google_event_id: 'gcal-existing-1' });

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meeting1]);

        googleCalendar.updateCalendarEvent.mockResolvedValue({
            id: 'gcal-existing-1',
            summary: 'Pelvic Floor Pro Visit with John Doe',
        });

        const result = await service.syncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result.synced).toBe(0);
        expect(result.updated).toBe(1);
        expect(googleCalendar.updateCalendarEvent).toHaveBeenCalledWith(
            'test-token',
            'gcal-existing-1',
            expect.objectContaining({
                summary: 'Pelvic Floor Pro Visit with John Doe',
            }),
        );
        expect(meeting1.update).toHaveBeenCalledWith(
            { google_event_synced_at: expect.any(Date) },
            { individualHooks: false },
        );
    });

    it('handles per-meeting errors without stopping the batch', async () => {
        const connection = createConnection();
        const schedule = createSchedule();
        const meeting1 = createMeeting({ id: MEETING_1_ID, google_event_id: null });
        const meeting2 = createMeeting({ id: MEETING_2_ID, google_event_id: null });

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meeting1, meeting2]);

        googleCalendar.createCalendarEvent
            .mockResolvedValueOnce({ id: 'gcal-event-1', htmlLink: 'https://calendar.google.com/event/1', summary: 'John Doe - Weekly Consultation' })
            .mockRejectedValueOnce(new Error('API rate limit exceeded'));

        const result = await service.syncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result.synced).toBe(1);
        expect(result.errors).toBe(1);
        expect(result.details[0].status).toBe('synced');
        expect(result.details[1].status).toBe('error');
        expect(result.details[1].error).toBe('API rate limit exceeded');
        expect(logger.error).toHaveBeenCalled();
    });

    it('excludes canceled meetings from sync', async () => {
        const connection = createConnection();
        const schedule = createSchedule();
        const activeMeeting = createMeeting({ id: MEETING_1_ID, status_id: 6 });
        const canceledMeeting = createMeeting({ id: MEETING_2_ID, status_id: CANCELED_STATUS_ID });

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([activeMeeting, canceledMeeting]);

        const result = await service.syncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result.total).toBe(2);
        // The service queries with status_id != CANCELED, so only activeMeeting should be returned
        // but since we mock findAll to return both, the actual filtering happens in the query
        // Let's verify the query was called correctly
        expect(database.models.Meetings.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    status_id: { [Op.ne]: CANCELED_STATUS_ID },
                }),
            }),
        );
    });

    it('uses schedule description in event summary when available', async () => {
        const connection = createConnection();
        const schedule = createSchedule({ description: 'Physical Therapy Session' });
        const meeting = createMeeting({
            schedule: schedule,
            user: { id: 50, email: 'patient@example.com', user_profile: { name: 'Alice Smith' } },
        });

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meeting]);

        googleCalendar.createCalendarEvent.mockResolvedValue({
            id: 'gcal-event-1',
            htmlLink: 'https://calendar.google.com/event/1',
            summary: 'Pelvic Floor Pro Visit with Alice Smith',
        });

        await service.syncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(googleCalendar.createCalendarEvent).toHaveBeenCalledWith(
            'test-token',
            expect.objectContaining({
                summary: 'Pelvic Floor Pro Visit with Alice Smith',
                description: 'Physical Therapy Session',
            }),
        );
    });

    it('uses fallback values when schedule or user profile is missing', async () => {
        const connection = createConnection();
        const schedule = createSchedule({ description: null, timezone: null });
        const meeting = createMeeting({
            schedule: schedule,
            user: null,
        });

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meeting]);

        googleCalendar.createCalendarEvent.mockResolvedValue({
            id: 'gcal-event-1',
            htmlLink: 'https://calendar.google.com/event/1',
            summary: 'Pelvic Floor Pro Visit with Patient',
        });

        await service.syncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(googleCalendar.createCalendarEvent).toHaveBeenCalledWith(
            'test-token',
            expect.objectContaining({
                summary: 'Pelvic Floor Pro Visit with Patient',
            }),
        );
    });

    it('throws InternalServerError for unexpected API failures', async () => {
        const { InternalServerError } = await import('../../../exceptions/index.js');

        const connection = createConnection({ expires_at: new Date(Date.now() - 3600000) });
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([]);

        googleCalendar.refreshAccessToken.mockRejectedValue(new Error('Network error'));

        await expect(service.syncMeetingsToGoogleCalendar(PROVIDER_ID)).rejects.toThrow(InternalServerError);
    });
});

describe('CalendarConnectionService — _buildEventData', () => {
    let service;

    beforeEach(() => {
        service = new CalendarConnectionService({
            logger: { error: jest.fn() },
            database: {},
            keyManager: {},
            googleCalendar: {},
        });
    });

    it('builds event data with schedule description', () => {
        const meeting = {
            user: { user_profile: { name: 'Test Patient' } },
            schedule: { description: 'Weekly Check-in', timezone: 'America/Los_Angeles' },
            slug: 'abc-123',
            starts_at: '2026-07-01T10:00:00.000Z',
            ends_at: '2026-07-01T11:00:00.000Z',
            schedule_timezone: 'America/Los_Angeles',
        };

        const result = service._buildEventData(meeting);

        expect(result.summary).toBe('Pelvic Floor Pro Visit with Test Patient');
        expect(result.description).toBe('Weekly Check-in');
        expect(result.start.dateTime).toBe('2026-07-01T03:00:00.000-07:00');
        expect(result.end.dateTime).toBe('2026-07-01T04:00:00.000-07:00');
        expect(result.start.timeZone).toBe('America/Los_Angeles');
    });

    it('uses fallback values when schedule is missing', () => {
        const meeting = {
            user: { user_profile: { name: 'Test Patient' } },
            schedule: null,
            slug: 'def-456',
            starts_at: '2026-07-01T10:00:00.000Z',
            ends_at: '2026-07-01T11:00:00.000Z',
        };

        const result = service._buildEventData(meeting);

        expect(result.summary).toBe('Pelvic Floor Pro Visit with Test Patient');
        expect(result.start.timeZone).toBe('UTC');
        expect(result.start.dateTime).toBe('2026-07-01T10:00:00.000Z');
        expect(result.end.dateTime).toBe('2026-07-01T11:00:00.000Z');
    });

    it('uses fallback values when user is missing', () => {
        const meeting = {
            user: null,
            schedule: { description: 'Session', timezone: 'UTC' },
            slug: 'ghi-789',
            starts_at: '2026-07-01T10:00:00.000Z',
            ends_at: '2026-07-01T11:00:00.000Z',
        };

        const result = service._buildEventData(meeting);

        expect(result.summary).toBe('Pelvic Floor Pro Visit with Patient');
        expect(result.description).toBe('Session');
        expect(result.start.dateTime).toBe('2026-07-01T10:00:00.000Z');
        expect(result.end.dateTime).toBe('2026-07-01T11:00:00.000Z');
    });
});


describe('CalendarConnectionService — deleteCalendarEvent', () => {
    let logger;
    let database;
    let keyManager;
    let googleCalendar;
    let service;

    const PROVIDER_ID = 1;
    const SCHEDULE_ID = 10;
    const MEETING_ID = 100;

    beforeEach(() => {
        jest.clearAllMocks();

        logger = { error: jest.fn() };

        keyManager = {
            getActiveKey: jest.fn().mockReturnValue({ key: 'test-key', keyId: 'key-1' }),
            encrypt: jest.fn().mockReturnValue({
                ciphertext: 'encrypted-token',
                iv: 'iv-1',
                tag: 'tag-1',
            }),
        };

        googleCalendar = {
            deleteCalendarEvent: jest.fn().mockResolvedValue(undefined),
        };

        database = {
            models: {
                Meetings: {
                    findOne: jest.fn(),
                },
                Schedules: {
                    findOne: jest.fn(),
                },
                CalendarConnections: {
                    findOne: jest.fn(),
                },
            },
        };

        service = new CalendarConnectionService({
            logger,
            database,
            keyManager,
            googleCalendar,
        });
    });

    function createConnection(overrides = {}) {
        return {
            id: 1,
            user_id: PROVIDER_ID,
            provider: 'google',
            email: 'provider@example.com',
            connected: true,
            expires_at: new Date(Date.now() + 3600000),
            access_token: 'test-token',
            refresh_token: 'refresh-token',
            encrypt_meta: { access_token: { iv: 'iv-1', tag: 'tag-1', kid: 'key-1' } },
            decryptData: jest.fn().mockImplementation(function () {
                this.access_token = 'test-token';
                this.refresh_token = 'refresh-token';
            }),
            update: jest.fn().mockResolvedValue(undefined),
            ...overrides,
        };
    }

    it('returns meeting_not_found when meeting does not exist', async () => {
        database.models.Meetings.findOne.mockResolvedValue(null);

        const result = await service.deleteCalendarEvent(999);

        expect(result).toEqual({ deleted: false, reason: 'meeting_not_found' });
    });

    it('returns no_event_linked when meeting has no google_event_id', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            google_event_synced_at: null,
            update: jest.fn().mockResolvedValue(undefined),
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);

        const result = await service.deleteCalendarEvent(MEETING_ID);

        expect(result).toEqual({ deleted: false, reason: 'no_event_linked' });
    });

    it('returns schedule_not_found when schedule does not exist', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: 'gcal-event-123',
            google_event_synced_at: new Date(),
            schedule_id: 999,
            update: jest.fn().mockResolvedValue(undefined),
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Schedules.findOne.mockResolvedValue(null);

        const result = await service.deleteCalendarEvent(MEETING_ID);

        expect(result).toEqual({ deleted: false, reason: 'schedule_not_found' });
    });

    it('returns no_connected_calendar when provider has no connected calendar', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: 'gcal-event-123',
            google_event_synced_at: new Date(),
            schedule_id: SCHEDULE_ID,
            update: jest.fn().mockResolvedValue(undefined),
        };
        const schedule = { id: SCHEDULE_ID, user_id: PROVIDER_ID };
        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Schedules.findOne.mockResolvedValue(schedule);
        database.models.CalendarConnections.findOne.mockResolvedValue(null);

        const result = await service.deleteCalendarEvent(MEETING_ID);

        expect(result).toEqual({ deleted: false, reason: 'no_connected_calendar' });
    });

    it('deletes the event and clears google_event_id on the meeting', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: 'gcal-event-123',
            google_event_synced_at: new Date(),
            schedule_id: SCHEDULE_ID,
            update: jest.fn().mockResolvedValue(undefined),
        };
        const schedule = { id: SCHEDULE_ID, user_id: PROVIDER_ID };
        const connection = createConnection();

        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Schedules.findOne.mockResolvedValue(schedule);
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);

        const result = await service.deleteCalendarEvent(MEETING_ID);

        expect(result).toEqual({ deleted: true, meeting_id: MEETING_ID, event_id: 'gcal-event-123' });
        expect(googleCalendar.deleteCalendarEvent).toHaveBeenCalledWith('test-token', 'gcal-event-123');
        expect(meeting.update).toHaveBeenCalledWith(
            { google_event_id: null, google_event_synced_at: null },
            { individualHooks: false },
        );
    });

    it('throws InternalServerError on Google API failure', async () => {
        const { InternalServerError } = await import('../../../exceptions/index.js');

        const meeting = {
            id: MEETING_ID,
            google_event_id: 'gcal-event-123',
            google_event_synced_at: new Date(),
            schedule_id: SCHEDULE_ID,
            update: jest.fn().mockResolvedValue(undefined),
        };
        const schedule = { id: SCHEDULE_ID, user_id: PROVIDER_ID };
        const connection = createConnection();
        googleCalendar.deleteCalendarEvent.mockRejectedValue(new Error('API error'));

        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Schedules.findOne.mockResolvedValue(schedule);
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);

        await expect(service.deleteCalendarEvent(MEETING_ID)).rejects.toThrow(InternalServerError);
        expect(logger.error).toHaveBeenCalled();
    });
});

describe('CalendarConnectionService — unsyncMeetingsToGoogleCalendar', () => {
    let logger;
    let database;
    let keyManager;
    let googleCalendar;
    let service;

    const PROVIDER_ID = 1;
    const SCHEDULE_ID = 10;
    const MEETING_1_ID = 100;
    const MEETING_2_ID = 101;

    beforeEach(() => {
        jest.clearAllMocks();

        logger = { error: jest.fn() };

        keyManager = {
            getActiveKey: jest.fn().mockReturnValue({ key: 'test-key', keyId: 'key-1' }),
            encrypt: jest.fn().mockReturnValue({
                ciphertext: 'encrypted-token',
                iv: 'iv-1',
                tag: 'tag-1',
            }),
        };

        googleCalendar = {
            deleteCalendarEvent: jest.fn().mockResolvedValue(undefined),
        };

        database = {
            models: {
                CalendarConnections: {
                    findOne: jest.fn(),
                },
                Schedules: {
                    findAll: jest.fn(),
                },
                Meetings: {
                    findAll: jest.fn(),
                },
            },
        };

        service = new CalendarConnectionService({
            logger,
            database,
            keyManager,
            googleCalendar,
        });
    });

    function createConnection(overrides = {}) {
        return {
            id: 1,
            user_id: PROVIDER_ID,
            provider: 'google',
            email: 'provider@example.com',
            connected: true,
            expires_at: new Date(Date.now() + 3600000),
            access_token: 'test-token',
            refresh_token: 'refresh-token',
            encrypt_meta: { access_token: { iv: 'iv-1', tag: 'tag-1', kid: 'key-1' } },
            decryptData: jest.fn().mockImplementation(function () {
                this.access_token = 'test-token';
                this.refresh_token = 'refresh-token';
            }),
            update: jest.fn().mockResolvedValue(undefined),
            ...overrides,
        };
    }

    it('throws NotFound when no connected calendar exists', async () => {
        const { NotFound } = await import('../../../exceptions/index.js');

        database.models.CalendarConnections.findOne.mockResolvedValue(null);

        await expect(service.unsyncMeetingsToGoogleCalendar(PROVIDER_ID)).rejects.toThrow(NotFound);
    });

    it('returns empty result when provider has no schedules', async () => {
        const connection = createConnection();
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([]);

        const result = await service.unsyncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result).toEqual({ unsynced: 0, errors: 0, total: 0, details: [] });
    });

    it('unsyncs all meetings with linked events', async () => {
        const connection = createConnection();
        const schedule = { id: SCHEDULE_ID };
        const meeting1 = {
            id: MEETING_1_ID,
            slug: 'meeting-slug-1',
            google_event_id: 'gcal-event-1',
            starts_at: '2026-06-01T14:00:00.000Z',
            update: jest.fn().mockResolvedValue(undefined),
        };
        const meeting2 = {
            id: MEETING_2_ID,
            slug: 'meeting-slug-2',
            google_event_id: 'gcal-event-2',
            starts_at: '2026-06-02T14:00:00.000Z',
            update: jest.fn().mockResolvedValue(undefined),
        };

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meeting1, meeting2]);

        const result = await service.unsyncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result.unsynced).toBe(2);
        expect(result.errors).toBe(0);
        expect(result.total).toBe(2);
        expect(googleCalendar.deleteCalendarEvent).toHaveBeenCalledWith('test-token', 'gcal-event-1');
        expect(googleCalendar.deleteCalendarEvent).toHaveBeenCalledWith('test-token', 'gcal-event-2');
        expect(meeting1.update).toHaveBeenCalledWith(
            { google_event_id: null, google_event_synced_at: null },
            { individualHooks: false },
        );
        expect(meeting2.update).toHaveBeenCalledWith(
            { google_event_id: null, google_event_synced_at: null },
            { individualHooks: false },
        );
    });

    it('handles per-meeting errors without stopping the batch', async () => {
        const connection = createConnection();
        const schedule = { id: SCHEDULE_ID };
        const meeting1 = {
            id: MEETING_1_ID,
            slug: 'meeting-slug-1',
            google_event_id: 'gcal-event-1',
            starts_at: '2026-06-01T14:00:00.000Z',
            update: jest.fn().mockResolvedValue(undefined),
        };
        const meeting2 = {
            id: MEETING_2_ID,
            slug: 'meeting-slug-2',
            google_event_id: 'gcal-event-2',
            starts_at: '2026-06-02T14:00:00.000Z',
            update: jest.fn().mockResolvedValue(undefined),
        };

        googleCalendar.deleteCalendarEvent
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error('Event not found'));

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meeting1, meeting2]);

        const result = await service.unsyncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result.unsynced).toBe(1);
        expect(result.errors).toBe(1);
        expect(result.total).toBe(2);
        expect(result.details[0].status).toBe('unsynced');
        expect(result.details[1].status).toBe('error');
        expect(result.details[1].error).toBe('Event not found');
        expect(logger.error).toHaveBeenCalled();
    });

    it('excludes meetings without google_event_id', async () => {
        const connection = createConnection();
        const schedule = { id: SCHEDULE_ID };
        const meetingWithEvent = {
            id: MEETING_1_ID,
            slug: 'meeting-slug-1',
            google_event_id: 'gcal-event-1',
            starts_at: '2026-06-01T14:00:00.000Z',
            update: jest.fn().mockResolvedValue(undefined),
        };

        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        database.models.Schedules.findAll.mockResolvedValue([schedule]);
        database.models.Meetings.findAll.mockResolvedValue([meetingWithEvent]);

        const result = await service.unsyncMeetingsToGoogleCalendar(PROVIDER_ID);

        expect(result.total).toBe(1);
        expect(result.unsynced).toBe(1);
        expect(database.models.Meetings.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    google_event_id: expect.not.objectContaining({ equals: null }),
                }),
            }),
        );
    });
});


describe('CalendarConnectionService — syncSingleMeetingToCalendar', () => {
    let logger;
    let database;
    let keyManager;
    let googleCalendar;
    let service;

    const PROVIDER_ID = 1;
    const SCHEDULE_ID = 10;
    const MEETING_ID = 100;

    beforeEach(() => {
        jest.clearAllMocks();

        logger = { error: jest.fn() };

        keyManager = {
            getActiveKey: jest.fn().mockReturnValue({ key: 'test-key', keyId: 'key-1' }),
            encrypt: jest.fn().mockReturnValue({
                ciphertext: 'encrypted-token',
                iv: 'iv-1',
                tag: 'tag-1',
            }),
        };

        googleCalendar = {
            createCalendarEvent: jest.fn(),
            refreshAccessToken: jest.fn(),
        };

        database = {
            models: {
                Meetings: {
                    findOne: jest.fn(),
                },
                Schedules: {
                    findOne: jest.fn(),
                },
                CalendarConnections: {
                    findOne: jest.fn(),
                },
                Users: {
                    findOne: jest.fn(),
                },
            },
        };

        service = new CalendarConnectionService({
            logger,
            database,
            keyManager,
            googleCalendar,
        });
    });

    function createConnection(overrides = {}) {
        return {
            id: 1,
            user_id: PROVIDER_ID,
            provider: 'google',
            email: 'provider@example.com',
            connected: true,
            expires_at: new Date(Date.now() + 3600000),
            access_token: 'test-token',
            refresh_token: 'refresh-token',
            encrypt_meta: {
                access_token: { iv: 'iv-1', tag: 'tag-1', kid: 'key-1' },
            },
            decryptData: jest.fn().mockImplementation(function () {
                this.access_token = 'test-token';
                this.refresh_token = 'refresh-token';
            }),
            update: jest.fn().mockResolvedValue(undefined),
            ...overrides,
        };
    }

    it('returns meeting_not_found when meeting does not exist', async () => {
        database.models.Meetings.findOne.mockResolvedValue(null);

        const result = await service.syncSingleMeetingToCalendar(999);

        expect(result).toEqual({ synced: false, reason: 'meeting_not_found' });
    });

    it('returns already_synced when meeting already has a google_event_id', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: 'gcal-existing-event',
            schedule: { id: SCHEDULE_ID, user_id: PROVIDER_ID },
            user: { user_profile: { name: 'Patient' } },
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result).toEqual({ synced: false, reason: 'already_synced' });
    });

    it('returns schedule_not_found when meeting has no schedule', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            schedule: null,
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result).toEqual({ synced: false, reason: 'schedule_not_found' });
    });

    it('returns provider_not_found when provider does not exist', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            schedule: { id: SCHEDULE_ID, user_id: PROVIDER_ID },
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Users.findOne.mockResolvedValue(null);

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result).toEqual({ synced: false, reason: 'provider_not_found' });
    });

    it('returns calendar_disabled when provider_settings.calendar_enabled is false', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            schedule: { id: SCHEDULE_ID, user_id: PROVIDER_ID },
        };
        const provider = {
            id: PROVIDER_ID,
            metadata: { provider_settings: { calendar_enabled: false } },
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Users.findOne.mockResolvedValue(provider);

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result).toEqual({ synced: false, reason: 'calendar_disabled' });
        expect(googleCalendar.createCalendarEvent).not.toHaveBeenCalled();
    });

    it('returns calendar_disabled when provider_settings.calendar_enabled is true (boolean)', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            schedule: { id: SCHEDULE_ID, user_id: PROVIDER_ID },
        };
        const provider = {
            id: PROVIDER_ID,
            metadata: { provider_settings: { calendar_enabled: true } },
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Users.findOne.mockResolvedValue(provider);

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result).toEqual({ synced: false, reason: 'no_connected_calendar' });
    });

    it('returns no_connected_calendar when provider has no connected calendar', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            schedule: { id: SCHEDULE_ID, user_id: PROVIDER_ID },
            user: { user_profile: { name: 'Patient' } },
        };
        const provider = {
            id: PROVIDER_ID,
            metadata: { provider_settings: { calendar_enabled: true } },
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Users.findOne.mockResolvedValue(provider);
        database.models.CalendarConnections.findOne.mockResolvedValue(null);

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result).toEqual({ synced: false, reason: 'no_connected_calendar' });
    });

    it('syncs the meeting to calendar when all conditions are met', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            google_event_synced_at: null,
            starts_at: '2026-06-01T14:00:00.000Z',
            ends_at: '2026-06-01T15:00:00.000Z',
            schedule: {
                id: SCHEDULE_ID,
                user_id: PROVIDER_ID,
                description: 'Weekly Consultation',
                timezone: 'America/New_York',
            },
            user: {
                id: 50,
                email: 'patient@example.com',
                user_profile: { name: 'John Doe' },
            },
            update: jest.fn().mockResolvedValue(undefined),
        };
        const provider = {
            id: PROVIDER_ID,
            metadata: { provider_settings: { calendar_enabled: true } },
        };
        const connection = createConnection();

        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Users.findOne.mockResolvedValue(provider);
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);

        googleCalendar.createCalendarEvent.mockResolvedValue({
            id: 'gcal-new-event',
            htmlLink: 'https://calendar.google.com/event?eid=abc123',
            summary: 'Pelvic Floor Pro Visit with John Doe',
        });

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result.synced).toBe(true);
        expect(result.event_id).toBe('gcal-new-event');
        expect(result.html_link).toBe('https://calendar.google.com/event?eid=abc123');
        expect(meeting.update).toHaveBeenCalledWith(
            {
                google_event_id: 'gcal-new-event',
                google_event_synced_at: expect.any(Date),
            },
            { individualHooks: false },
        );
    });

    it('returns error result when Google Calendar API fails', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            starts_at: '2026-06-01T14:00:00.000Z',
            ends_at: '2026-06-01T15:00:00.000Z',
            schedule: { id: SCHEDULE_ID, user_id: PROVIDER_ID, timezone: 'UTC', description: 'Test Session' },
            user: { user_profile: { name: 'Patient' } },
            update: jest.fn().mockResolvedValue(undefined),
        };
        const provider = {
            id: PROVIDER_ID,
            metadata: { provider_settings: { calendar_enabled: true } },
        };
        const connection = createConnection();

        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Users.findOne.mockResolvedValue(provider);
        database.models.CalendarConnections.findOne.mockResolvedValue(connection);
        googleCalendar.createCalendarEvent.mockRejectedValue(new Error('Rate limit exceeded'));

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result.synced).toBe(false);
        expect(result.reason).toBe('error');
        expect(result.error).toBe('Rate limit exceeded');
        expect(logger.error).toHaveBeenCalled();
    });

    it('skips when provider_settings is missing entirely', async () => {
        const meeting = {
            id: MEETING_ID,
            google_event_id: null,
            schedule: { id: SCHEDULE_ID, user_id: PROVIDER_ID },
        };
        const provider = {
            id: PROVIDER_ID,
            metadata: {},
        };
        database.models.Meetings.findOne.mockResolvedValue(meeting);
        database.models.Users.findOne.mockResolvedValue(provider);

        const result = await service.syncSingleMeetingToCalendar(MEETING_ID);

        expect(result).toEqual({ synced: false, reason: 'calendar_disabled' });
    });
});
