import { SYSTEM_AUDITS } from '../../constants/index.js';
import PracticeResource from '../../resources/practice.resource.js';

export default class PracticeController {
    constructor({ practiceService, loggerService }) {
        this.practiceService = practiceService;
        this.loggerService = loggerService;
    }

    async handleCreatePracticeRoute({ req, res }) {
        try {
            req.body.license = JSON.parse(req.body.license);
        } catch (e) {
            /** empty */
        }
        const practice = await this.practiceService.create({
            ...req.body,
            ...req.files,
        });

        // this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.CREATE_EXERCISE);

        return res.status(201).json(new PracticeResource(practice));
    }

    async handleGetPracticesRoute({ req, res }) {
        const list = await this.practiceService.list({
            ...req.query,
        });

        const { data, ...metadata } = list;

        return res.json({
            data: PracticeResource.collection(data),
            ...metadata,
        });
    }

    async handleGetPracticeRoute({ res, practice }) {
        return res.json(new PracticeResource(practice));
    }

    async handleRemovePracticeRoute({ req, res, practice }) {
        await practice.destroy();

        // this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_EXERCISE);

        return res.json({ msg: 'Successfully removed practice.' });
    }

    async handleUpdatePracticeRoute({ req, res, practice }) {
        try {
            req.body.license = JSON.parse(req.body.license);
        } catch (e) {
            /** empty */
        }

        practice = await this.practiceService.update(practice, {
            ...req.body,
            ...req.files,
        });

        // this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.UPDATE_EXERCISE);

        return res.json(new PracticeResource(practice));
    }
}
