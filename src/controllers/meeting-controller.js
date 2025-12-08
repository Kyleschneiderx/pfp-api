import { REPORT_DEFAULT_PAGE, REPORT_DEFAULT_ITEMS, SYSTEM_AUDITS } from '../constants/index.js';

export default class MeetingController {
    constructor({ meetingService, loggerService, inviteService }) {
        this.meetingService = meetingService;
        this.loggerService = loggerService;
        this.inviteService = inviteService;
    }

    async handleCreateMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.createMeeting({
            userId: req.auth.user_id,
            scheduleId: req.body.schedule_id,
            stripePriceId: req.body.stripe_price_id,
            voucher_id: req.body.voucher_id,
            startsAt: req.body.starts_at,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.status(201).json(meeting);
    }

    async handleGetMeetingsRoute({ req, res }) {
        const list = await this.meetingService.getMeetingList({
            userId: req.auth.user_id,
            search: req.query.search,
            scheduleId: req.query.schedule_id,
            statusId: req.query.status_id,
            slug: req.query.slug,
            startsAt: req.query.starts_at ? new Date(req.query.starts_at).toISOString() : undefined,
            endsAt: req.query.ends_at ? new Date(req.query.ends_at).toISOString() : undefined,
            sort: req.query.sort,
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(list);
    }

    async handleGetMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.getMeetingById(req.params.id);

        return res.json(meeting);
    }

    async handleRemoveMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.getMeetingById(req.params.id);

        await this.meetingService.removeMeeting(req.params.id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed meeting.' });
    }

    async handleUpdateMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.updateMeeting({
            id: req.params.id,
            stripePriceId: req.body.stripe_price_id,
            startsAt: req.body.starts_at,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json(meeting);
    }

    async handleCancelMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.cancelMeeting(req.params.id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CANCEL_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully canceled meeting.' });
    }

    async handleCompleteMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.completeMeeting({ id: req.params.id, soapNotes: req.body.soap_notes });

        await this.inviteService.createVisitDiscount(meeting.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.COMPLETE_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json(meeting);
    }

    async handleDraftMeetingRoute({ req, res }) {
        const meeting = await this.meetingService.draftMeeting({ id: req.params.id, soapNotes: req.body.soap_notes });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.DRAFT_MEETING, {
            resource_id: meeting.id,
            resource_type: meeting.constructor.getTableName(),
        });

        return res.json(meeting);
    }

    async handleTranscribeMeetingRoute({ req, res }) {
        await this.meetingService.generateTranscription(req.params.id);

        return res.json({ msg: 'Processing transcription. Please come back and check again after a few minutes.' });
    }

    async handleGenerateNotesRoute({ req, res }) {
        const generatedNotes = await this.meetingService.generateSoapNotes(req.params.id);

        return res.json(generatedNotes);
    }
}
