import { REPORT_DEFAULT_PAGE, REPORT_DEFAULT_ITEMS, SYSTEM_AUDITS } from '../constants/index.js';

export default class ScheduleController {
    constructor({ scheduleService, loggerService }) {
        this.scheduleService = scheduleService;
        this.loggerService = loggerService;
    }

    async handleCreateScheduleRoute(req, res) {
        const schedule = await this.scheduleService.createSchedule({
            userId: req.auth.user_id,
            name: req.body.name,
            description: req.body.description,
            availabilityId: req.body.availability_id,
            availabilityMetadata: req.body.availability_metadata,
            duration: req.body.duration,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_SCHEDULE);

        return res.status(201).json(schedule);
    }

    async handleGetSchedulesRoute(req, res) {
        const list = await this.scheduleService.getScheduleList({
            name: req.query.name,
            availabilityId: req.query.availability_id,
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });

        return res.json(list);
    }

    async handleGetScheduleRoute(req, res) {
        const schedule = await this.scheduleService.getScheduleById(req.params.id);

        return res.json(schedule);
    }

    async handleRemoveScheduleRoute(req, res) {
        await this.scheduleService.removeSchedule(req.params.id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_SCHEDULE);

        return res.json({ msg: 'Successfully removed schedule.' });
    }

    async handleUpdateScheduleRoute(req, res) {
        const schedule = await this.scheduleService.updateSchedule({
            id: req.params.id,
            name: req.body.name,
            description: req.body.description,
            availabilityId: req.body.availability_id,
            availabilityMetadata: req.body.availability_metadata,
            duration: req.body.duration,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_SCHEDULE);

        return res.json(schedule);
    }
}
