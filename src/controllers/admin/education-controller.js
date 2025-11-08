import {
    REPORT_DEFAULT_PAGE,
    REPORT_DEFAULT_ITEMS,
    ADMIN_ACCOUNT_TYPE_ID,
    PUBLISHED_EDUCATION_STATUS_ID,
    SYSTEM_AUDITS,
} from '../../constants/index.js';
import EducationResource from '../../resources/education-resource.js';
import * as exceptions from '../../exceptions/index.js';

export default class EducationController {
    constructor({ educationService, userService, notificationService, loggerService }) {
        this.educationService = educationService;
        this.userService = userService;
        this.notificationService = notificationService;
        this.loggerService = loggerService;
    }

    async handleCreateEducationRoute({ req, res }) {
        const education = await this.educationService.create({
            ...req.body,
            ...req.files,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_EDUCATION);

        return res.status(201).json(new EducationResource(education));
    }

    async handleGetEducationsRoute({ req, res }) {
        const list = await this.educationService.list({
            include: ['status', 'categories'],
            ...req.query,
        });

        const { data, ...metadata } = list;
        return res.json({ data: EducationResource.collection(data), ...metadata });
    }

    async handleGetEducationRoute({ req, res, education }) {
        await education.reload({ include: [{ association: 'status' }, { association: 'categories', through: { as: 'content_categories' } }] });

        return res.json(new EducationResource(education));
    }

    async handleRemoveEducationRoute({ req, res, education }) {
        if (await this.educationService.isEducationAssociatedWithPfPlan(education.id)) {
            throw new exceptions.Conflict('Education is associated with a PF plan');
        }

        await this.educationService.remove(education);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_EDUCATION);

        return res.json({ msg: 'Successfully removed education.' });
    }

    async handleUpdateEducationRoute({ req, res, education }) {
        education = await this.educationService.update(education, {
            ...req.body,
            ...req.files,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_EDUCATION);

        return res.json(new EducationResource(education));
    }
}
