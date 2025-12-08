import { REPORT_DEFAULT_PAGE, REPORT_DEFAULT_ITEMS, SYSTEM_AUDITS } from '../../constants/index.js';

export default class ScheduleController {
    constructor({ scheduleService, loggerService, meetingService }) {
        this.scheduleService = scheduleService;
        this.meetingService = meetingService;
        this.loggerService = loggerService;
    }

    async handleCreateScheduleRoute({ req, res }) {
        const schedule = await this.scheduleService.createSchedule({
            userId: req.auth.user_id,
            timezone: req.body.timezone,
            description: req.body.description,
            availabilities: req.body.availabilities,
            duration: req.body.duration,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_SCHEDULE, {
            resource_id: schedule.id,
            resource_type: schedule.constructor.getTableName(),
        });

        return res.status(201).json(schedule);
    }

    /**
     *
     * @deprecated
     * @returns
     */
    async handleGetSchedulesRoute({ req, res }) {
        const list = await this.scheduleService.getScheduleList({
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(list);
    }

    /**
     *
     * @deprecated
     * @returns
     */
    async handleGetScheduleRoute({ req, res }) {
        const schedule = await this.scheduleService.getScheduleById(req.params.id);

        return res.json(schedule);
    }

    /**
     *
     * @deprecated
     * @returns
     */
    async handleGetScheduleMeetingsRoute({ req, res }) {
        const list = await this.meetingService.getMeetingList({
            scheduleId: req.params.id,
            meetingDate: req.query.meeting_date,
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        list.data.forEach((d) => {
            delete d.dataValues.user_profile;
            delete d.dataValues.schedule;
        });

        return res.json(list);
    }

    async handleRemoveScheduleRoute({ req, res }) {
        const schedule = await this.scheduleService.getScheduleById(req.params.id);

        await this.scheduleService.removeSchedule(req.params.id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_SCHEDULE, {
            resource_id: schedule.id,
            resource_type: schedule.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed schedule.' });
    }

    async handleUpdateScheduleRoute({ req, res }) {
        const schedule = await this.scheduleService.updateSchedule({
            id: req.params.id,
            timezone: req.body.timezone,
            description: req.body.description,
            availabilities: req.body.availabilities,
            duration: req.body.duration,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_SCHEDULE, {
            resource_id: schedule.id,
            resource_type: schedule.constructor.getTableName(),
        });

        return res.json(schedule);
    }
}
