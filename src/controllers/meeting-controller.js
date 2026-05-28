import { SYSTEM_AUDITS } from '../constants/index.js';
import MeetingResource from '../resources/meeting-resource.js';

export default class MeetingController {
    constructor({ meetingService, loggerService, inviteService, calendarConnectionService }) {
        this.meetingService = meetingService;
        this.loggerService = loggerService;
        this.inviteService = inviteService;
        this.calendarConnectionService = calendarConnectionService;
    }

    async handleCreateMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.create({
            user_id: req.auth.user_id,
            ...req.body,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        // Fire-and-forget: sync meeting to provider calendar if enabled
        this.calendarConnectionService.syncSingleMeetingToCalendar(meeting.id).catch((error) => {
            this.loggerService.logger.error(`Background calendar sync failed for meeting ${meeting.id}`, error);
        });

        return res.status(201).json(new MeetingResource(meeting));
    }

    async handleGetMeetingsRoute({ req, res }) {
        const list = await this.meetingService.list({
            ...req.query,
            user_id: req.auth.user_id,
            starts_at: req.query.starts_at ? new Date(req.query.starts_at).toISOString() : undefined,
            ends_at: req.query.ends_at ? new Date(req.query.ends_at).toISOString() : undefined,
            include: ['schedule', 'user_profile', 'status', 'address'],
        });

        const { data, ...metadata } = list;

        return res.json({ data: MeetingResource.collection(data), ...metadata });
    }

    async handleGetMeetingRoute({ res, meeting }) {
        await meeting.reload({
            include: [
                {
                    association: 'schedule',
                    include: [{ association: 'user_profile' }],
                },
                { association: 'user_profile' },
                { association: 'status' },
            ],
        });

        meeting.decryptData();

        return res.json(new MeetingResource(meeting));
    }

    async handleCancelMeetingRoute({ req, res, meeting }) {
        meeting = await this.meetingService.cancelMeeting(meeting);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CANCEL_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        // Remove linked Google Calendar event if present
        if (meeting.google_event_id) {
            try {
                await this.calendarConnectionService.deleteCalendarEvent(meeting.id);
            } catch (error) {
                this.loggerService.logger.error('Failed to delete Google Calendar event for canceled meeting', error);
            }
        }

        return res.json({ msg: 'Successfully canceled meeting.' });
    }

    async handleGetMeetingSessionRoute({ req, res, meeting }) {
        const session = await this.meetingService.createChimeSession(meeting, req.auth.user_id);

        await session.meeting.reload({
            include: [
                {
                    association: 'schedule',
                    include: [{ association: 'user_profile' }],
                },
                { association: 'user_profile' },
                { association: 'status' },
            ],
        });

        session.meeting.decryptData();

        return res.json({
            chime_meeting: session.chime_meeting,
            attendee: session.attendee,
            meeting: new MeetingResource(session.meeting),
        });
    }
}
