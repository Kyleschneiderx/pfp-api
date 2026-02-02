import * as exceptions from '../exceptions/index.js';
import { SYSTEM_AUDITS } from '../constants/index.js';
import BowelDiaryResource from '../resources/bowel-diary-resource.js';

export default class BowelDiaryController {
    constructor({ bowelDiaryService, loggerService }) {
        this.bowelDiaryService = bowelDiaryService;
        this.loggerService = loggerService;
    }

    async handleUpsertBowelDiaryRoute({ req, res }) {
        const data = {
            user_id: req.auth.user_id,
            diary_date: req.body.diary_date,
            woke_up_at: req.body.woke_up_at,
            went_to_sleep_at: req.body.went_to_sleep_at,
            time_slots: req.body.time_slots,
        };
        const { record, created } = await this.bowelDiaryService.upsert(data);

        this.loggerService.logSystemAudit(req.auth.user_id, created ? SYSTEM_AUDITS.CREATE_BOWEL_DIARY : SYSTEM_AUDITS.UPDATE_BOWEL_DIARY, {
            resource_id: record.id,
            resource_type: record.constructor.getTableName(),
        });

        if (record.encrypt_meta?.time_slots) record.decryptData();

        return res.status(200).json(new BowelDiaryResource(record));
    }

    async handleGetBowelDiaryListRoute({ req, res }) {
        const list = await this.bowelDiaryService.list({
            ...req.query,
            user_id: req.auth.user_id,
            starts_at: req.query.starts_at ? new Date(req.query.starts_at).toISOString() : undefined,
            ends_at: req.query.ends_at ? new Date(req.query.ends_at).toISOString() : undefined,
        });

        const { data, ...metadata } = list;

        return res.json({ data: BowelDiaryResource.collection(data), ...metadata });
    }

    async handleGetBowelDiaryRoute({ req, res, bowelDiary }) {
        if (bowelDiary.user_id !== req.auth.user_id) throw new exceptions.Forbidden('Access denied');
        await bowelDiary.reload();
        bowelDiary.decryptData();

        return res.json(new BowelDiaryResource(bowelDiary));
    }

    async handleRemoveBowelDiaryRoute({ req, res, bowelDiary }) {
        if (bowelDiary.user_id !== req.auth.user_id) throw new exceptions.Forbidden('Access denied');
        await bowelDiary.destroy();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_BOWEL_DIARY, {
            resource_id: bowelDiary.id,
            resource_type: bowelDiary.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed bowel diary entry.' });
    }
}
