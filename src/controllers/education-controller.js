import {
    REPORT_DEFAULT_PAGE,
    REPORT_DEFAULT_ITEMS,
    ADMIN_ACCOUNT_TYPE_ID,
    FAVORITE_EDUCATION_STATUS,
    UNFAVORITE_EDUCATION_STATUS,
    PUBLISHED_EDUCATION_STATUS_ID,
    SYSTEM_AUDITS,
} from '../constants/index.js';

export default class EducationController {
    constructor({ educationService, userService, notificationService, loggerService }) {
        this.educationService = educationService;
        this.userService = userService;
        this.notificationService = notificationService;
        this.loggerService = loggerService;
    }

    async handleGetEducationsRoute({ req, res }) {
        const list = await this.educationService.getEducations({
            id: req.query.id,
            title: req.query.title,
            sort: req.query.sort,
            page: Number(req.query.page ?? REPORT_DEFAULT_PAGE),
            pageItems: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
            statusId: PUBLISHED_EDUCATION_STATUS_ID,
        });
        return res.json(list);
    }

    async handleGetEducationRoute({ req, res }) {
        const education = await this.educationService.getEducationDetails(req.params.id, {
            authenticatedUser: req.auth,
        });

        return res.json(education);
    }

    async handleAddFavoriteEducationRoute({ req, res }) {
        const userWorkoutFavorite = await this.educationService.updateUserFavoriteEducations(
            req.auth.user_id,
            req.params.id,
            FAVORITE_EDUCATION_STATUS,
        );

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.ADD_FAVORITE_EDUCATION);

        return res.json(userWorkoutFavorite);
    }

    async handleRemoveFavoriteEducationRoute({ req, res }) {
        await this.educationService.updateUserFavoriteEducations(req.auth.user_id, req.params.id, UNFAVORITE_EDUCATION_STATUS);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_FAVORITE_EDUCATION);

        return res.json({ msg: 'Successfully removed education to favorites.' });
    }

    async handleGetFavoriteEducationsRoute({ req, res }) {
        const favorites = await this.educationService.getEducations({
            id: req.query.id,
            title: req.query.title,
            statusId: PUBLISHED_EDUCATION_STATUS_ID,
            favorite: {
                userId: req.auth.user_id,
            },
            page: req.query.page ?? REPORT_DEFAULT_PAGE,
            pageItems: req.query.page_items ?? REPORT_DEFAULT_ITEMS,
        });

        return res.json(favorites);
    }
}
