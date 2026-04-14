import { PUBLISHED_PF_PLAN_STATUS_ID, FAVORITE_PF_PLAN_STATUS, UNFAVORITE_PF_PLAN_STATUS, SYSTEM_AUDITS } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';
import PfPlanResource from '../resources/pf-plan-resource.js';

export default class PfPlanController {
    constructor({ pfPlanService, userService, loggerService }) {
        this.pfPlanService = pfPlanService;
        this.userService = userService;
        this.loggerService = loggerService;
    }

    async handleGetPfPlanCategoriesRoute({ req, res }) {
        const categories = await this.pfPlanService.getPfPlanCategories();
        return res.json(categories);
    }

    async handleGetPfPlansRoute({ req, res }) {
        const list = await this.pfPlanService.list({
            sort: [
                ['trimester', 'DESC'],
                ['id', 'DESC'],
            ],
            ...req.query,
            auth: req.auth,
            user_id: [null, req.auth.user_id],
            include: ['status', 'categories', 'user_pf_plan_progress', 'user_favorite_pf_plans', 'user_pf_plan'],
            status_id: PUBLISHED_PF_PLAN_STATUS_ID,
        });

        const { data, ...metadata } = list;

        return res.json({ data: PfPlanResource.collection(data), ...metadata });
    }

    async handleGetPfPlanRoute({ req, res, pfPlan }) {
        if (pfPlan.status_id !== PUBLISHED_PF_PLAN_STATUS_ID) {
            throw new exceptions.NotFound('No record found');
        }

        await pfPlan.reload({
            include: [
                { association: 'status' },
                { association: 'categories', through: { association: 'content_categories' } },
                {
                    association: 'user_pf_plan_progress',
                    limit: 1,
                    separate: true,
                    required: false,
                    order: [['updated_at', 'DESC']],
                    where: { user_id: req.auth.user_id },
                },
                {
                    association: 'user_favorite_pf_plans',
                    where: {
                        user_id: req.auth.user_id,
                    },
                    required: false,
                },
                {
                    association: 'user_pf_plan',
                    where: {
                        user_id: req.auth.user_id,
                    },
                    required: false,
                },
                {
                    association: 'pf_plan_dailies',
                    include: [{ association: 'pf_plan_daily_contents', include: [{ association: 'exercise' }, { association: 'education' }] }],
                },
            ],
            order: [
                ['pf_plan_dailies', 'day', 'ASC'],
                ['pf_plan_dailies', 'pf_plan_daily_contents', 'arrangement', 'ASC'],
            ],
        });

        return res.json(new PfPlanResource(pfPlan));
    }

    async handleAddFavoritePfPlanRoute({ req, res, pfPlan }) {
        const userPfPlanFavorite = await this.pfPlanService.updateUserFavoritePfPlans(req.auth.user_id, pfPlan.id, FAVORITE_PF_PLAN_STATUS);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.ADD_FAVORITE_PF_PLAN, {
            resource_id: userPfPlanFavorite.id,
            resource_type: userPfPlanFavorite.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.json(userPfPlanFavorite);
    }

    async handleRemoveFavoritePfPlanRoute({ req, res, pfPlan }) {
        const userPfPlanFavorite = await this.pfPlanService.updateUserFavoritePfPlans(req.auth.user_id, pfPlan.id, UNFAVORITE_PF_PLAN_STATUS);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_FAVORITE_PF_PLAN, {
            resource_id: userPfPlanFavorite.id,
            resource_type: userPfPlanFavorite.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.json({ msg: 'Successfully removed PF plan to favorites.' });
    }

    async handleGetFavoritePfPlansRoute({ req, res }) {
        const list = await this.pfPlanService.list({
            ...req.query,
            auth: req.auth,
            is_custom: false,
            user_id: [null, req.auth.user_id],
            include: ['status', 'categories', 'user_pf_plan_progress', 'user_favorite_pf_plans'],
            status_id: PUBLISHED_PF_PLAN_STATUS_ID,
            favorite: true,
        });

        const { data, ...metadata } = list;

        return res.json({ data: PfPlanResource.collection(data), ...metadata });
    }

    async handleSelectPfPlanRoute({ req, res, pfPlan }) {
        await this.pfPlanService.selectPfPlan(pfPlan.id, req.auth.user_id, { isStartOver: req.body.is_start_over ?? false });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.SELECT_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.json({ msg: 'Successfully selected PF plan.' });
    }

    async handleDeselectPfPlanRoute({ req, res, pfPlan }) {
        await this.pfPlanService.deselectPfPlan(pfPlan.id, req.auth.user_id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.DESELECT_PF_PLAN, {
            resource_id: pfPlan.id,
            resource_type: pfPlan.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.json({ msg: 'Successfully deselected PF plan.' });
    }

    async handleUpdatePfPlanProgressRoute({ req, res, pfPlan }) {
        const pfPlanProgress = await this.pfPlanService.updatePfPlanProgress(pfPlan.id, {
            userId: req.auth.user_id,
            content: req.pfPlanContent,
            pfPlanDaily: req.pfPlanDaily,
            isSkip: req.body.is_skip,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_PF_PLAN_PROGRESS, {
            resource_id: pfPlanProgress.id,
            resource_type: pfPlanProgress.constructor.getTableName(),
            name: pfPlan.name,
        });

        return res.json(pfPlanProgress);
    }
}
