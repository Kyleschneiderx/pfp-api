import { SYSTEM_AUDITS } from '../../constants/index.js';
import MeetingResource from '../../resources/meeting-resource.js';

export default class MeetingController {
    constructor({ meetingService, loggerService, inviteService, calendarConnectionService }) {
        this.meetingService = meetingService;
        this.loggerService = loggerService;
        this.inviteService = inviteService;
        this.calendarConnectionService = calendarConnectionService;
    }

    async handleGetMeetingsRoute({ req, res }) {
        const list = await this.meetingService.list({
            ...req.query,
            starts_at: req.query.starts_at ? new Date(req.query.starts_at).toISOString() : undefined,
            ends_at: req.query.ends_at ? new Date(req.query.ends_at).toISOString() : undefined,
            include: ['schedule', 'user_profile', 'status'],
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

    async handleRemoveMeetingRoute({ req, res, meeting }) {
        await meeting.destroy();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed meeting.' });
    }

    async handleUpdateMeetingRoute({ req, res, meeting }) {
        meeting = await this.meetingService.update(meeting, {
            stripe_price_id: req.body.stripe_price_id,
            starts_at: req.body.starts_at,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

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

    async handleCompleteMeetingRoute({ req, res, meeting }) {
        meeting = await this.meetingService.completeMeeting(meeting, { soap_notes: req.body.soap_notes });

        await this.inviteService.createVisitDiscount(meeting.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.COMPLETE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json(new MeetingResource(meeting));
    }

    async handleRefundMeetingRoute({ req, res, meeting }) {
        const refund = await this.meetingService.refundVisit(meeting, { amount: req.body.amount });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REFUND_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully refunded visit.', refund_id: refund.id, amount: refund.amount, status: refund.status });
    }

    async handleDraftMeetingRoute({ req, res, meeting }) {
        meeting = await this.meetingService.draftMeeting(meeting, { soap_notes: req.body.soap_notes });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.DRAFT_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json(new MeetingResource(meeting));
    }

    async handleTranscribeMeetingRoute({ res, meeting }) {
        const { invoked } = await this.meetingService.triggerChimeTranscription(meeting);

        return res.json({
            msg: invoked
                ? 'Transcription started. Please come back and check again after a few minutes.'
                : 'Transcription already exists or is already processing.',
        });
    }

    async handleGenerateNotesRoute({ res, meeting }) {
        const generatedNotes = await this.meetingService.generateSoapNotes(meeting);

        return res.json(generatedNotes);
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

    async handleStartMeetingRecordingRoute({ res, meeting }) {
        await this.meetingService.startMeetingRecording(meeting);

        return res.json({ msg: 'Recording started.' });
    }

    async handleStopMeetingRecordingRoute({ res, meeting }) {
        await this.meetingService.stopMeetingRecording(meeting);

        return res.json({ msg: 'Recording stopped.' });
    }
}
