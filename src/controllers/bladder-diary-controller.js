import * as exceptions from '../exceptions/index.js';
import { SYSTEM_AUDITS } from '../constants/index.js';
import BladderDiaryResource from '../resources/bladder-diary-resource.js';

export default class BladderDiaryController {
    constructor({ bladderDiaryService, loggerService }) {
        this.bladderDiaryService = bladderDiaryService;
        this.loggerService = loggerService;
    }

    async handleUpsertBladderDiaryRoute({ req, res }) {
        const data = {
            user_id: req.auth.user_id,
            diary_date: req.body.diary_date,
            time_slots: req.body.time_slots,
            pads_used: req.body.pads_used,
            diapers_used: req.body.diapers_used,
        };
        const { record, created } = await this.bladderDiaryService.upsert(data);

        this.loggerService.logSystemAudit(req.auth.user_id, created ? SYSTEM_AUDITS.CREATE_BLADDER_DIARY : SYSTEM_AUDITS.UPDATE_BLADDER_DIARY, {
            resource_id: record.id,
            resource_type: record.constructor.getTableName(),
        });

        if (record.encrypt_meta?.time_slots) record.decryptData();

        return res.status(200).json(new BladderDiaryResource(record));
    }

    async handleGetBladderDiaryListRoute({ req, res }) {
        const list = await this.bladderDiaryService.list({
            ...req.query,
            user_id: req.auth.user_id,
            starts_at: req.query.starts_at ? new Date(req.query.starts_at).toISOString() : undefined,
            ends_at: req.query.ends_at ? new Date(req.query.ends_at).toISOString() : undefined,
        });

        const { data, ...metadata } = list;

        return res.json({ data: BladderDiaryResource.collection(data), ...metadata });
    }

    async handleGetBladderDiaryRoute({ req, res, bladderDiary }) {
        if (bladderDiary.user_id !== req.auth.user_id) throw new exceptions.Forbidden('Access denied');
        await bladderDiary.reload();
        bladderDiary.decryptData();

        return res.json(new BladderDiaryResource(bladderDiary));
    }

    async handleRemoveBladderDiaryRoute({ req, res, bladderDiary }) {
        if (bladderDiary.user_id !== req.auth.user_id) throw new exceptions.Forbidden('Access denied');
        await bladderDiary.destroy();

        this.loggerService.logSystemAudit(req.auth.user_id, SYSTEM_AUDITS.REMOVE_BLADDER_DIARY, {
            resource_id: bladderDiary.id,
            resource_type: bladderDiary.constructor.getTableName(),
        });

        return res.json({ msg: 'Successfully removed bladder diary entry.' });
    }
}
