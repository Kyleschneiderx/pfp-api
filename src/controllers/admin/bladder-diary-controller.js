import { SYSTEM_AUDITS } from '../../constants/index.js';
import BladderDiaryResource from '../../resources/bladder-diary-resource.js';

export default class BladderDiaryControllerAdmin {
    constructor({ bladderDiaryService, loggerService }) {
        this.bladderDiaryService = bladderDiaryService;
        this.loggerService = loggerService;
    }

    async handleGetBladderDiaryListRoute({ req, res }) {
        const list = await this.bladderDiaryService.list({
            ...req.query,
            user_id: req.query.user_id,
            starts_at: req.query.starts_at ? new Date(req.query.starts_at).toISOString() : undefined,
            ends_at: req.query.ends_at ? new Date(req.query.ends_at).toISOString() : undefined,
        });

        const { data, ...metadata } = list;

        return res.json({ data: BladderDiaryResource.collection(data), ...metadata });
    }

    async handleGetBladderDiaryRoute({ res, bladderDiary }) {
        await bladderDiary.reload();
        bladderDiary.decryptData();

        return res.json(new BladderDiaryResource(bladderDiary));
    }

    async handleRemoveBladderDiaryRoute({ req, res, bladderDiary }) {
        await bladderDiary.destroy();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_BLADDER_DIARY, {
            resource_id: bladderDiary.id,
            resource_type: bladderDiary.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed bladder diary entry.' });
    }
}
