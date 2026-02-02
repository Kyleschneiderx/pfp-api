import { SYSTEM_AUDITS } from '../../constants/index.js';
import BowelDiaryResource from '../../resources/bowel-diary-resource.js';

export default class BowelDiaryControllerAdmin {
    constructor({ bowelDiaryService, loggerService }) {
        this.bowelDiaryService = bowelDiaryService;
        this.loggerService = loggerService;
    }

    async handleGetBowelDiaryListRoute({ req, res }) {
        const list = await this.bowelDiaryService.list({
            ...req.query,
            user_id: req.query.user_id,
            starts_at: req.query.starts_at ? new Date(req.query.starts_at).toISOString() : undefined,
            ends_at: req.query.ends_at ? new Date(req.query.ends_at).toISOString() : undefined,
        });

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.LIST_BOWEL_DIARY, {
            patient_user_id: req.query.user_id ?? null,
            record_count: list.data?.length ?? 0,
        });

        const { data, ...metadata } = list;

        return res.json({ data: BowelDiaryResource.collection(data), ...metadata });
    }

    async handleGetBowelDiaryRoute({ req, res, bowelDiary }) {
        await bowelDiary.reload();
        bowelDiary.decryptData();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.VIEW_BOWEL_DIARY, {
            resource_id: bowelDiary.id,
            resource_type: bowelDiary.constructor.getTableName(),
            patient_user_id: bowelDiary.user_id,
        });

        return res.json(new BowelDiaryResource(bowelDiary));
    }

    async handleRemoveBowelDiaryRoute({ req, res, bowelDiary }) {
        await bowelDiary.destroy();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_BOWEL_DIARY, {
            resource_id: bowelDiary.id,
            resource_type: bowelDiary.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed bowel diary entry.' });
    }
}
