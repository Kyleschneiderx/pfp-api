import * as exceptions from '../exceptions/index.js';

export default class UserToolsService {
    constructor({ logger, database }) {
        this.database = database;
        this.logger = logger;
    }

    async get(userId) {
        try {
            let record = await this.database.models.UserTools.findOne({
                where: { user_id: userId },
            });
            if (!record) {
                record = await this.database.models.UserTools.create({
                    user_id: userId,
                    bladder_diary_enabled: false,
                    bowel_diary_enabled: false,
                });
            }
            return record;
        } catch (error) {
            this.logger.error('Failed to get user tools', error);
            throw new exceptions.InternalServerError('Failed to get user tools', error);
        }
    }

    async upsert(data) {
        try {
            const existing = await this.database.models.UserTools.findOne({
                where: { user_id: data.user_id },
            });
            if (existing) {
                const record = await this.update(existing, data);
                return { record, created: false };
            }
            const record = await this.create(data);
            return { record, created: true };
        } catch (error) {
            this.logger.error('Failed to upsert user tools', error);
            throw new exceptions.InternalServerError('Failed to upsert user tools', error);
        }
    }

    async create(data) {
        try {
            return this.database.models.UserTools.create({
                user_id: data.user_id,
                bladder_diary_enabled: data.bladder_diary_enabled ?? false,
                bowel_diary_enabled: data.bowel_diary_enabled ?? false,
            });
        } catch (error) {
            this.logger.error('Failed to create user tools', error);
            throw new exceptions.InternalServerError('Failed to create user tools', error);
        }
    }

    async update(record, data) {
        try {
            const updates = {};
            if (data.bladder_diary_enabled !== undefined) {
                updates.bladder_diary_enabled = data.bladder_diary_enabled;
            }
            if (data.bowel_diary_enabled !== undefined) {
                updates.bowel_diary_enabled = data.bowel_diary_enabled;
            }
            await record.update(updates);
            await record.reload();
            return record;
        } catch (error) {
            this.logger.error('Failed to update user tools', error);
            throw new exceptions.InternalServerError('Failed to update user tools', error);
        }
    }
}
