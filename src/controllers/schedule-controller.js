import { REPORT_DEFAULT_PAGE, REPORT_DEFAULT_ITEMS, SYSTEM_AUDITS } from '../constants/index.js';
import MeetingResource from '../resources/meeting-resource.js';
import ScheduleResource from '../resources/schedule-resource.js';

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

        return res.status(201).json(new ScheduleResource(schedule));
    }

    async handleGetSchedulesRoute({ req, res }) {
        const list = await this.scheduleService.getScheduleList({
            auth: req.auth,
            state: req.query.state,
            latitude: req.query.latitude,
            longitude: req.query.longitude,
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        const { data, ...metadata } = list;

        return res.json({ data: ScheduleResource.collection(data), ...metadata });
    }

    async handleGetScheduleRoute({ req, res }) {
        const schedule = await this.scheduleService.getScheduleById(req.params.id);

        return res.json(new ScheduleResource(schedule));
    }

    async handleGetScheduleMeetingsRoute({ req, res, schedule }) {
        const list = await this.meetingService.list({
            schedule_id: schedule.id,
            ...req.query,
        });

        const { data, ...metadata } = list;

        data.forEach((d) => {
            delete d.dataValues.user_profile;
            delete d.dataValues.schedule;
        });

        return res.json({ data: MeetingResource.collection(data), ...metadata });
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

        return res.json(new ScheduleResource(schedule));
    }
}
