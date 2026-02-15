import { SYSTEM_AUDITS } from '../../constants/index.js';
import PfPlanResource from '../../resources/pf-plan-resource.js';

export default class PfPlanController {
    constructor({ pfPlanService, userService, loggerService }) {
        this.pfPlanService = pfPlanService;
        this.userService = userService;
        this.loggerService = loggerService;
    }

    async handleCreatePfPlanRoute({ req, res }) {
        const pfPlan = await this.pfPlanService.create({
            ...req.body,
            ...req.files,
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
        } catch (e) {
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

    async handleGetPfPlanRoute({ res, pfPlan }) {
        await pfPlan.reload({
            include: [
                { association: 'status' },
                { association: 'categories', through: { association: 'content_categories' } },
                {
                    association: 'pf_plan_dailies',
                    include: [
                        { association: 'pf_plan_daily_contents', include: [{ association: 'exercise' }, { association: 'education' }] },
                        { association: 'custom_forms' },
                    ],
                },
            ],
            order: [
                ['pf_plan_dailies', 'day', 'ASC'],
                ['pf_plan_dailies', 'pf_plan_daily_contents', 'arrangement', 'ASC'],
            ],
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
        pfPlan = await this.pfPlanService.update(pfPlan, {
            ...req.body,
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
