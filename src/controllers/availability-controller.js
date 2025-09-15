import { REPORT_DEFAULT_PAGE, REPORT_DEFAULT_ITEMS, SYSTEM_AUDITS } from '../constants/index.js';

export default class AvailabilityController {
    constructor({ availabilityService, loggerService }) {
        this.availabilityService = availabilityService;
        this.loggerService = loggerService;
    }

    async handleCreateAvailabilityRoute(req, res) {
        const exercise = await this.availabilityService.createAvailability({
            userId: req.auth.user_id,
            name: req.body.name,
            timezone: req.body.timezone,
            rules: req.body.rules,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_AVAILABILITY);

        return res.status(201).json(exercise);
    }

    async handleGetAvailabilitiesRoute(req, res) {
        const list = await this.availabilityService.getAvailabilityList({
            name: req.query.name,
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
        });
        return res.json(list);
    }

    async handleGetAvailabilityRoute(req, res) {
        const availability = await this.availabilityService.getAvailabilityById(req.params.id);

        return res.json(availability);
    }

    async handleRemoveAvailabilityRoute(req, res) {
        await this.availabilityService.removeAvailability(req.params.id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_AVAILABILITY);

        return res.json({ msg: 'Successfully removed availability.' });
    }

    async handleUpdateAvailabilityRoute(req, res) {
        const availability = await this.availabilityService.updateAvailability({
            id: req.params.id,
            name: req.body.name,
            timezone: req.body.timezone,
            rules: req.body.rules,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_AVAILABILITY);

        return res.json(availability);
    }
}
