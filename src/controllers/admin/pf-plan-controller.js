import {
    REPORT_DEFAULT_PAGE,
    REPORT_DEFAULT_ITEMS,
    ADMIN_ACCOUNT_TYPE_ID,
    PUBLISHED_PF_PLAN_STATUS_ID,
    FAVORITE_PF_PLAN_STATUS,
    UNFAVORITE_PF_PLAN_STATUS,
    PREMIUM_USER_TYPE_ID,
    SYSTEM_AUDITS,
} from '../../constants/index.js';
import * as exceptions from '../../exceptions/index.js';

export default class PfPlanController {
    constructor({ pfPlanService, userService, loggerService }) {
        this.pfPlanService = pfPlanService;
        this.userService = userService;
        this.loggerService = loggerService;
    }

    async handleCreatePfPlanRoute({ req, res }) {
        const pfPlan = await this.pfPlanService.createPfPlan({
            name: req.body.name,
            description: req.body.description,
            categoryId: req.body.category_id,
            isCustom: req.body.is_custom,
            content: req.body.content,
            statusId: req.body.status_id,
            photo: req?.files?.photo,
            dailies: req.body.dailies,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_PF_PLAN);

        return res.status(201).json(pfPlan);
    }

    async handleGetPfPlansRoute({ req, res }) {
        let withArchive = false;

        try {
            withArchive = JSON.parse(req.query.with_archive);
        } catch (e) {
            /** empty */
        }

        const list = await this.pfPlanService.getPfPlans({
            authenticatedUser: req.auth,
            id: req.query.id,
            userId: req.query.user_id,
            name: req.query.name,
            sort: req.query.sort,
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
            ...(ADMIN_ACCOUNT_TYPE_ID !== req.auth.account_type_id && {
                statusId: PUBLISHED_PF_PLAN_STATUS_ID,
            }),
            withArchive: withArchive,
        });

        return res.json(list);
    }

    async handleGetPfPlanRoute({ req, res }) {
        let withArchive = false;

        try {
            withArchive = JSON.parse(req.query.with_archive);
        } catch (e) {
            /** empty */
        }

        const workout = await this.pfPlanService.getPfPlanDetails(req.params.id, {
            authenticatedUser: req.auth,
            ...(ADMIN_ACCOUNT_TYPE_ID !== req.auth.account_type_id && {
                statusId: PUBLISHED_PF_PLAN_STATUS_ID,
            }),
            ...(ADMIN_ACCOUNT_TYPE_ID === req.auth.account_type_id && {
                withArchive: withArchive,
            }),
        });

        return res.json(workout);
    }

    async handleRemovePfPlanRoute({ req, res }) {
        await this.pfPlanService.removePfPlan(req.params.id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_PF_PLAN);

        return res.json({ msg: 'Successfully removed PF plan.' });
    }

    async handleUpdatePfPlanRoute({ req, res }) {
        const workout = await this.pfPlanService.updatePfPlan({
            id: req.params.id,
            name: req.body.name,
            description: req.body.description,
            categoryId: req.body.category_id,
            isCustom: req.body.is_custom,
            content: req.body.content,
            statusId: req.body.status_id,
            photo: req?.files?.photo,
            dailies: req.body.dailies,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_PF_PLAN);

        return res.json(workout);
    }

    async handleDuplicatePfPlanRoute({ req, res }) {
        const pfPlan = await this.pfPlanService.duplicatePfPlan(req.params.id);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.DUPLICATE_PF_PLAN);

        return res.status(201).json(pfPlan);
    }
}
