import { Sequelize } from 'sequelize';
import * as exceptions from '../exceptions/index.js';

export default class BladderDiaryService {
    constructor({ logger, database, keyManager, queryBuilder }) {
        this.database = database;
        this.logger = logger;
        this.keyManager = keyManager;
        this.queryBuilder = queryBuilder;
    }

    async create(data) {
        try {
            const slots = Array.isArray(data.time_slots) ? data.time_slots : [];
            const activeKey = this.keyManager.getActiveKey();
            const encrypted = this.keyManager.encrypt(activeKey.key, Buffer.from(JSON.stringify(slots), 'utf8'));
            const encryptMeta = {
                time_slots: {
                    kid: activeKey.keyId,
                    iv: encrypted.iv,
                    tag: encrypted.tag,
                },
            };

            const record = await this.database.models.BladderDiaryEntries.create({
                user_id: data.user_id,
                diary_date: data.diary_date,
                time_slots: encrypted.ciphertext,
                pads_used: data.pads_used ?? null,
                diapers_used: data.diapers_used ?? null,
                encrypt_meta: encryptMeta,
            });

            return record;
        } catch (error) {
            this.logger.error('Failed to create bladder diary entry', error);
            throw new exceptions.InternalServerError('Failed to create bladder diary entry', error);
        }
    }

    async upsert(data) {
        try {
            const existing = await this.database.models.BladderDiaryEntries.findOne({
                where: { user_id: data.user_id, diary_date: data.diary_date },
            });
            if (existing) {
                const record = await this.update(existing, data);
                return { record, created: false };
            }
            const record = await this.create(data);
            return { record, created: true };
        } catch (error) {
            this.logger.error('Failed to upsert bladder diary entry', error);
            throw new exceptions.InternalServerError('Failed to upsert bladder diary entry', error);
        }
    }

    async list(filter) {
        try {
            const builder = this.queryBuilder.init(filter);
            const list = builder.paginateResult(
                await this.database.models.BladderDiaryEntries.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    where: {
                        ...builder.allowedFilter('user_id'),
                        ...(filter.starts_at && { diary_date: { [Sequelize.Op.gte]: filter.starts_at } }),
                        ...(filter.starts_at && filter.ends_at && { diary_date: { [Sequelize.Op.lte]: filter.ends_at } }),
                    },
                    ...builder.allowedSort(['id', 'diary_date']),
                    ...builder.allowedPaginate(),
                }),
            );

            list.data.forEach((row) => {
                if (row.encrypt_meta?.time_slots) row.decryptData();
            });

            return list;
        } catch (error) {
            this.logger.error('Failed to get bladder diary list', error);
            throw new exceptions.InternalServerError('Failed to get bladder diary list', error);
        }
    }

    async update(record, data) {
        try {
            const updates = {
                diary_date: data.diary_date,
                pads_used: data.pads_used,
                diapers_used: data.diapers_used,
            };
            if (data.time_slots !== undefined) {
                const slots = Array.isArray(data.time_slots) ? data.time_slots : [];
                const activeKey = this.keyManager.getActiveKey();
                const encrypted = this.keyManager.encrypt(activeKey.key, Buffer.from(JSON.stringify(slots), 'utf8'));
                updates.time_slots = encrypted.ciphertext;
                updates.encrypt_meta = {
                    ...record.encrypt_meta,
                    time_slots: { kid: activeKey.keyId, iv: encrypted.iv, tag: encrypted.tag },
                };
            }
            await record.update(updates);
            await record.reload();
            if (record.encrypt_meta?.time_slots) record.decryptData();

            return record;
        } catch (error) {
            this.logger.error('Failed to update bladder diary entry', error);
            throw new exceptions.InternalServerError('Failed to update bladder diary entry', error);
        }
    }
}
