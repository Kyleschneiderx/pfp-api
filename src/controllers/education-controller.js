import { FAVORITE_EDUCATION_STATUS, UNFAVORITE_EDUCATION_STATUS, PUBLISHED_EDUCATION_STATUS_ID, SYSTEM_AUDITS } from '../constants/index.js';
import EducationResource from '../resources/education-resource.js';

export default class EducationController {
    constructor({ educationService, userService, notificationService, loggerService }) {
        this.educationService = educationService;
        this.userService = userService;
        this.notificationService = notificationService;
        this.loggerService = loggerService;
    }

    async handleGetEducationsRoute({ req, res }) {
        const list = await this.educationService.list({
            auth: req.auth,
            ...req.query,
            include: ['status', 'user_favorite_educations'],
            status_id: PUBLISHED_EDUCATION_STATUS_ID,
        });

        const { data, ...metadata } = list;

        return res.json({
            data: EducationResource.collection(data),
            ...metadata,
        });
    }

    async handleGetEducationRoute({ req, res, education }) {
        await education.reload({
            include: [
                { association: 'status' },
                { association: 'reference_pf_plan' },
                { association: 'user_favorite_educations', where: { user_id: req.auth.user_id }, required: false },
            ],
        });

        education = await this.educationService.detail(education);

        const neededInfoFromShare = await education.shareInfo(req.auth.user_id);

        education.setDataValue('selected_pf_plan_id', neededInfoFromShare.selected_pf_plan_id);
        education.setDataValue('user_type_id', neededInfoFromShare.user_type_id);

        return res.json(new EducationResource(education));
    }

    async handleAddFavoriteEducationRoute({ req, res, education }) {
        const userEducationFavorite = await this.educationService.updateUserFavoriteEducations(
            req.auth.user_id,
            education.id,
            FAVORITE_EDUCATION_STATUS,
        );

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.ADD_FAVORITE_EDUCATION, {
            resource_id: userEducationFavorite.id,
            resource_type: userEducationFavorite.constructor.getTableName(),
            title: education.title,
        });

        return res.json(userEducationFavorite);
    }

    async handleRemoveFavoriteEducationRoute({ req, res, education }) {
        const userEducationFavorite = await this.educationService.updateUserFavoriteEducations(
            req.auth.user_id,
            education.id,
            UNFAVORITE_EDUCATION_STATUS,
        );

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_FAVORITE_EDUCATION, {
            resource_id: userEducationFavorite.id,
            resource_type: userEducationFavorite.constructor.getTableName(),
            title: education.title,
        });

        return res.json({ msg: 'Successfully removed education to favorites.' });
    }

    async handleGetFavoriteEducationsRoute({ req, res }) {
        const favorites = await this.educationService.list({
            auth: req.auth,
            ...req.query,
            include: ['status', 'categories', 'user_favorite_educations'],
            status_id: PUBLISHED_EDUCATION_STATUS_ID,
            favorite: true,
        });

        const { data, ...metadata } = favorites;

        return res.json({ data: EducationResource.collection(data), ...metadata });
    }
}
