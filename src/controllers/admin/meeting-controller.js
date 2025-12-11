import { SYSTEM_AUDITS } from '../../constants/index.js';
import MeetingResource from '../../resources/meeting-resource.js';

export default class MeetingController {
    constructor({ meetingService, loggerService, inviteService }) {
        this.meetingService = meetingService;
        this.loggerService = loggerService;
        this.inviteService = inviteService;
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
        meeting = await this.meetingService.updateMeeting(meeting, {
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

    async handleDraftMeetingRoute({ req, res, meeting }) {
        meeting = await this.meetingService.draftMeeting(meeting, { soap_notes: req.body.soap_notes });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.DRAFT_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json(new MeetingResource(meeting));
    }

    async handleTranscribeMeetingRoute({ res, meeting }) {
        await this.meetingService.generateTranscription(meeting);

        return res.json({ msg: 'Processing transcription. Please come back and check again after a few minutes.' });
    }

    async handleGenerateNotesRoute({ res, meeting }) {
        const generatedNotes = await this.meetingService.generateSoapNotes(meeting);

        return res.json(generatedNotes);
    }
}
