import { SYSTEM_AUDITS, ROLES } from '../../constants/index.js';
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
        const providerId = req.auth.roles.includes(ROLES.PROVIDER) ? req.auth.user_id : null;

        const education = await this.educationService.create({
            ...req.body,
            ...req.files,
            provider_id: providerId,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_EDUCATION, {
            resource_id: education.id,
            resource_type: education.constructor.getTableName(),
            title: education.title,
        });

        return res.status(201).json(new EducationResource(education));
    }

    async handleGetEducationsRoute({ req, res }) {
        const list = await this.educationService.list({
            auth: req.auth,
            include: ['status', 'categories'],
            ...req.query,
        });

        const { data, ...metadata } = list;
        return res.json({ data: EducationResource.collection(data), ...metadata });
    }

    async handleGetEducationRoute({ res, education }) {
        await education.reload({ include: [{ association: 'status' }, { association: 'categories', through: { as: 'content_categories' } }] });

        return res.json(new EducationResource(education));
    }

    async handleRemoveEducationRoute({ req, res, education }) {
        if (await this.educationService.isEducationAssociatedWithPfPlan(education.id)) {
            throw new exceptions.Conflict('Education is associated with a PF plan');
        }

        await this.educationService.remove(education);

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_EDUCATION, {
            resource_id: education.id,
            resource_type: education.constructor.getTableName(),
            title: education.title,
        });

        return res.json({ msg: 'Successfully removed education.' });
    }

    async handleUpdateEducationRoute({ req, res, education }) {
        education = await this.educationService.update(education, {
            ...req.body,
            ...req.files,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_EDUCATION, {
            resource_id: education.id,
            resource_type: education.constructor.getTableName(),
            title: education.title,
        });

        return res.json(new EducationResource(education));
    }
}
