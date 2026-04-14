import {
    ACTIVE_STATUS_ID,
    DRAFT_PF_PLAN_STATUS_ID,
    PUBLISHED_EDUCATION_STATUS_ID,
    PUBLISHED_PF_PLAN_STATUS_ID,
    ROLES,
} from '../constants/index.js';
import Helper from '../utils/helper.js';
import * as exceptions from '../exceptions/index.js';

const OG_DESC_MAX = 300;

function truncateText(text, maxLen) {
    if (!text) return '';
    const t = String(text).trim();
    if (t.length <= maxLen) return t;
    return `${t.slice(0, maxLen - 1)}…`;
}

function plainTextFromHtml(html, maxLen) {
    if (!html) return '';
    const t = String(html)
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return truncateText(t, maxLen);
}

function assetImageUrl(path) {
    if (!path) return null;
    const url = Helper.generateAssetUrl(path);
    return url || null;
}

export default class OpengraphController {
    constructor({ database, userService }) {
        this.database = database;
        this.userService = userService;
    }

    async handleGetEducationOpengraphRoute({ res, education }) {
        if (education.status_id !== PUBLISHED_EDUCATION_STATUS_ID) {
            throw new exceptions.NotFound('No record found');
        }

        await education.reload({
            include: [{ association: 'reference_pf_plan', attributes: ['id', 'status_id'], required: false }],
        });

        let referencePfPlanId = education.reference_pf_plan_id;
        if (education.reference_pf_plan && education.reference_pf_plan.status_id === DRAFT_PF_PLAN_STATUS_ID) {
            referencePfPlanId = null;
        }

        const description =
            education.description?.trim() || plainTextFromHtml(education.content, OG_DESC_MAX) || truncateText(education.title, OG_DESC_MAX);

        const image = assetImageUrl(education.photo) || assetImageUrl(education.media_upload) || education.media_url || null;

        return res.json({
            type: 'education',
            title: education.title,
            description: truncateText(description, OG_DESC_MAX),
            image,
            canonical_path: `/mobile-app/education?id=${education.id}`,
            reference_pf_plan_id: referencePfPlanId,
        });
    }

    async handleGetPfPlanOpengraphRoute({ res, pfPlan }) {
        if (pfPlan.status_id !== PUBLISHED_PF_PLAN_STATUS_ID) {
            throw new exceptions.NotFound('No record found');
        }

        const description = truncateText(pfPlan.description, OG_DESC_MAX) || truncateText(pfPlan.name, OG_DESC_MAX);

        const image = assetImageUrl(pfPlan.photo) || assetImageUrl(pfPlan.media_upload) || pfPlan.media_url || null;

        return res.json({
            type: 'pf_plan',
            title: pfPlan.name,
            description,
            image,
            canonical_path: `/mobile-app/pf-plan?id=${pfPlan.id}`,
        });
    }

    async handleGetProviderOpengraphRoute({ res, user }) {
        if (user.status_id !== ACTIVE_STATUS_ID) {
            throw new exceptions.NotFound('No record found');
        }

        const providerRole = await this.database.models.UserRoles.findOne({
            where: { user_id: user.id, role_id: ROLES.PROVIDER },
        });

        if (!providerRole) {
            throw new exceptions.NotFound('No record found');
        }

        let profile;
        try {
            profile = await this.userService.getUserProfile(user.id);
        } catch {
            throw new exceptions.NotFound('No record found');
        }

        const name = profile?.name?.trim() || 'Pelvic Floor Pro';
        const title = `${name} — Pelvic Floor Pro`;
        const description =
            truncateText(profile?.description, OG_DESC_MAX) ||
            `${name} invites you to join Pelvic Floor Pro. Download the app to get started.`;

        const image = profile?.photo ? Helper.generatePublicAssetUrl(profile.photo) : null;

        return res.json({
            type: 'provider_invite',
            title,
            description: truncateText(description, OG_DESC_MAX),
            image,
            canonical_path: `/mobile-app/provider?id=${user.id}`,
        });
    }
}
