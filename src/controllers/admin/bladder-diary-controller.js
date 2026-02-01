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

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.LIST_BLADDER_DIARY, {
            patient_user_id: req.query.user_id ?? null,
            record_count: list.data?.length ?? 0,
        });

        const { data, ...metadata } = list;

        return res.json({ data: BladderDiaryResource.collection(data), ...metadata });
    }

    async handleGetBladderDiaryRoute({ req, res, bladderDiary }) {
        await bladderDiary.reload();
        bladderDiary.decryptData();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.VIEW_BLADDER_DIARY, {
            resource_id: bladderDiary.id,
            resource_type: bladderDiary.constructor.getTableName(),
            patient_user_id: bladderDiary.user_id,
        });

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
