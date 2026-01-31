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

        const { data, ...metadata } = list;

        return res.json({ data: BowelDiaryResource.collection(data), ...metadata });
    }

    async handleGetBowelDiaryRoute({ res, bowelDiary }) {
        await bowelDiary.reload();
        bowelDiary.decryptData();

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
