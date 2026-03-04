import { ROLES } from '../../constants/index.js';

export default class StatsController {
    constructor({ loggerService, statsService }) {
        this.loggerService = loggerService;
        this.statsService = statsService;
    }

    async handleGetUserSummaryRoute({ req, res }) {
        return res.json(
            await this.statsService.getUserSummary({
                provider_id: req.auth.roles.includes(ROLES.ADMIN) ? undefined : req.auth.user_id,
                period: req.query.period,
                date_from: req.query.date_from,
                date_to: req.query.date_to,
            }),
        );
    }

    async handlePageTrackingStatsRoute({ req, res }) {
        const stats = await this.statsService.getPageVisitStats({
            date_from: req.query.date_from,
            date_to: req.query.date_to,
        });
        return res.json(stats);
    }

    async handleInviteStatsRoute({ req, res }) {
        const providerFilter = req.auth.roles.includes(ROLES.ADMIN) ? undefined : req.auth.user_id;
        const stats = await this.statsService.getInviteStats({
            provider_id: providerFilter,
            period: req.query.period,
            date_from: req.query.date_from,
            date_to: req.query.date_to,
        });
        return res.json(stats);
    }

    async handleVisitPaymentStatsRoute({ req, res }) {
        const providerFilter = req.auth.roles.includes(ROLES.ADMIN) ? undefined : req.auth.user_id;
        const stats = await this.statsService.getVisitPaymentStats({
            provider_id: providerFilter,
            period: req.query.period,
            date_from: req.query.date_from,
            date_to: req.query.date_to,
        });
        return res.json(stats);
    }

    async handleAiMessageStatsRoute({ req, res }) {
        const stats = await this.statsService.getAiUserMessage({
            date_from: req.query.date_from,
            date_to: req.query.date_to,
        });

        return res.json(stats);
    }

    async handlePromoCodeStatsRoute({ req, res }) {
        const stats = await this.statsService.getPromoCodeStats({
            date_from: req.query.date_from,
            date_to: req.query.date_to,
        });
        return res.json(stats);
    }
}
