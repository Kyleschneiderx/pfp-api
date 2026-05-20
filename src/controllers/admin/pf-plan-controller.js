import { SYSTEM_AUDITS, ROLES } from '../../constants/index.js';
import PfPlanDailyResource from '../../resources/pf-plan-daily-resource.js';
import PfPlanResource from '../../resources/pf-plan-resource.js';

export default class PfPlanController {
    constructor({ pfPlanService, userService, loggerService }) {
        this.pfPlanService = pfPlanService;
        this.userService = userService;
        this.loggerService = loggerService;
    }

    async handleCreatePfPlanRoute({ req, res }) {
        const body = { ...req.body };
        delete body.dailies;

        const providerId = req.auth.roles.includes(ROLES.PROVIDER) ? req.auth.user_id : null;

        const pfPlan = await this.pfPlanService.create({
            ...body,
            ...req.files,
            provider_id: providerId,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.status(201).json(new PfPlanResource(pfPlan));
    }

    async handleGetPfPlansRoute({ req, res }) {
        let withArchive = false;

        try {
            withArchive = JSON.parse(req.query.with_archive);
        } catch {
            /** empty */
        }

        const list = await this.pfPlanService.list({
            auth: req.auth,
            ...req.query,
            user_id: req.query.user_id ?? null,
            include: ['status'],
            with_archive: withArchive,
        });

        const { data, ...metadata } = list;

        return res.json({ data: PfPlanResource.collection(data), ...metadata });
    }

    async handleGetPfPlanDailiesRoute({ req, res, pfPlan }) {
        const list = await this.pfPlanService.listPfPlanDailies(pfPlan.id, { ...req.query });
        const { data, ...metadata } = list;

        return res.json({ data: PfPlanDailyResource.collection(data), ...metadata });
    }

    async handleGetPfPlanDailyRoute({ req, res, pfPlan }) {
        const daily = await this.pfPlanService.getPfPlanDailyDetails(pfPlan.id, Number(req.params.pfPlanDaily));

        return res.json(new PfPlanDailyResource(daily));
    }

    async handleCreatePfPlanDailyRoute({ req, res, pfPlan }) {
        const daily = await this.pfPlanService.createPfPlanDaily(pfPlan.id, req.body);

        return res.status(201).json(new PfPlanDailyResource(daily));
    }

    async handleUpdatePfPlanDailyRoute({ req, res, pfPlan }) {
        const daily = await this.pfPlanService.updatePfPlanDaily(pfPlan.id, Number(req.params.pfPlanDaily), req.body);

        return res.json(new PfPlanDailyResource(daily));
    }

    async handleRemovePfPlanDailyRoute({ req, res, pfPlan }) {
        const dailyId = Number(req.params.pfPlanDaily);

        const daily = await this.pfPlanService.removePfPlanDaily(pfPlan.id, dailyId);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_PF_PLAN_DAILY, {
            resource_id: daily.id,
            resource_type: daily.constructor.getTableName(),
            pf_plan_id: pfPlan.id,
            name: daily.name,
        });

        return res.json({ msg: 'Successfully removed PF plan daily.' });
    }

    async handleReorderPfPlanDailyRoute({ req, res, pfPlan }) {
        const dailyId = Number(req.params.pfPlanDaily);

        const daily = await this.pfPlanService.reorderPfPlanDaily(pfPlan.id, dailyId, Number(req.body.day));

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REORDER_PF_PLAN_DAILIES, {
            resource_id: daily.id,
            resource_type: daily.constructor.getTableName(),
            pf_plan_id: pfPlan.id,
            day: daily.day,
        });

        return res.json(new PfPlanDailyResource(daily));
    }

    async handleGetPfPlanRoute({ res, pfPlan }) {
        await pfPlan.reload({
            include: [{ association: 'status' }, { association: 'categories', through: { association: 'content_categories' } }],
            paranoid: false,
        });

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleRemovePfPlanRoute({ req, res, pfPlan }) {
        await this.pfPlanService.remove(pfPlan);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.json({ msg: 'Successfully removed PF plan.' });
    }

    async handleUpdatePfPlanRoute({ req, res, pfPlan }) {
        const body = { ...req.body };
        delete body.dailies;

        pfPlan = await this.pfPlanService.update(pfPlan, {
            ...body,
            ...req.files,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleDuplicatePfPlanRoute({ req, res, pfPlan }) {
        pfPlan = await this.pfPlanService.duplicate(pfPlan);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.DUPLICATE_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.status(201).json(new PfPlanResource(pfPlan));
    }
}
