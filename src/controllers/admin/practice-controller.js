import PracticeResource from '../../resources/practice-resource.js';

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

    async handleRemovePracticeRoute({ res, practice }) {
        await practice.destroy();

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

        return res.json(new PracticeResource(practice));
    }
}
