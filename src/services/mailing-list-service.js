import { Op } from 'sequelize';
import { IS_PRODUCTION, PELVIC_FLOOR_PRO_MAILING_LIST_NAME } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';
import { parseFullName } from 'parse-full-name';

const SENDGRID_JOB_SYNC_BATCH = 100;

export default class MailingListService {
    constructor({ logger, database, sendgrid }) {
        this.database = database;
        this.logger = logger;
        this.sendgrid = sendgrid;
    }

    _canProceedAction() {
        return IS_PRODUCTION || true;
    }

    async _getListIdByName(name) {
        try {
            return await this.sendgrid.findListIdByName(name);
        } catch (error) {
            this.logger.error('Failed to get list id by name.', error);
            throw new exceptions.InternalServerError('Failed to get list id by name.', error);
        }
    }

    async _createSendGridProfile(user, listId) {
        try {
            const parsedFullName = parseFullName(user.user_profile?.name);
            let userCategoryIds = user.metadata?.category_id;
            let userCategories = [];
            if (userCategoryIds) {
                try {
                    userCategoryIds = JSON.parse(userCategoryIds);
                } catch {
                    // empty
                }

                userCategories = await this.database.models.SurveyQuestionGroups.findAll({
                    where: {
                        id: userCategoryIds,
                    },
                });

                userCategories = userCategories.map((category) => category.value);
            }

            const upsertResult = await this.sendgrid.upsertContacts({
                list_ids: [listId],
                contacts: [
                    {
                        email: user.email,
                        first_name: parsedFullName?.first || undefined,
                        last_name: parsedFullName?.last || undefined,
                        custom_fields: {
                            pfp_user_id: String(user.id),
                            pfp_environment: process.env.APP_ENV,
                            pfp_categories: JSON.stringify(userCategories),
                        },
                    },
                ],
            });

            if (upsertResult?.job_id) {
                user.sendgrid_job_id = upsertResult.job_id;
            }
            user.save().catch((error) => {
                this.logger.error('Failed to save SendGrid job id to user.', error);
            });

            return upsertResult;
        } catch (error) {
            this.logger.error('Failed to create SendGrid profile.', error);
            throw new exceptions.InternalServerError('Failed to create SendGrid profile.', error);
        }
    }

    /**
     * Create tag
     *
     * @param {object} options - Options
     * @param {string} options.name Tag name
     * @returns {Promise<Object|void>} Tag (not supported with SendGrid)
     */
    async createTag(options) {
        if (!this._canProceedAction()) {
            return;
        }

        this.logger.warn('createTag is not supported when using SendGrid Marketing; skipping.', { name: options?.name });
    }

    /**
     * Remove tag
     *
     * @param {string} tagId Tag id
     * @returns {Promise<void>}
     */
    async removeTag(tagId) {
        if (!this._canProceedAction()) {
            return;
        }

        this.logger.warn('removeTag is not supported when using SendGrid Marketing; skipping.', { tagId });
    }

    async createList(options) {
        if (!this._canProceedAction()) {
            return;
        }

        try {
            const name = options?.name ?? PELVIC_FLOOR_PRO_MAILING_LIST_NAME;
            const existingId = await this._getListIdByName(name);

            if (existingId) {
                return;
            }

            return await this.sendgrid.createList(name);
        } catch (error) {
            if (error instanceof exceptions.InternalServerError) {
                throw error;
            }
            this.logger.error('Failed to create list.', error);
            throw new exceptions.InternalServerError('Failed to create list.', error);
        }
    }

    async addProfileToList(userId, listName = PELVIC_FLOOR_PRO_MAILING_LIST_NAME) {
        if (!this._canProceedAction()) {
            return;
        }

        const user = await this.database.models.Users.findOne({
            where: {
                id: userId,
            },
            include: ['user_profile'],
        });

        if (!user) {
            return;
        }

        if (user.sendgrid_id || user.sendgrid_job_id) {
            return;
        }

        try {
            let listId = await this._getListIdByName(listName);

            if (!listId) {
                const list = await this.createList({ name: listName });
                listId = list?.id ?? (await this._getListIdByName(listName));
            }

            if (!listId) {
                return;
            }

            await this._createSendGridProfile(user, listId);
        } catch (error) {
            if (error instanceof exceptions.InternalServerError) {
                throw error;
            }
            this.logger.error('Failed to add profile to list.', error);
            throw new exceptions.InternalServerError('Failed to add profile to list.', error);
        }
    }

    async processPendingSendgridImportJobs() {
        if (!this.sendgrid.isConfigured()) {
            return;
        }

        const users = await this.database.models.Users.findAll({
            where: {
                sendgrid_job_id: { [Op.ne]: null },
            },
            limit: SENDGRID_JOB_SYNC_BATCH,
        });

        for (const user of users) {
            try {
                const job = await this.sendgrid.getImportJobStatus(user.sendgrid_job_id);
                console.log(job);
                const status = job?.status;

                if (status === 'pending') {
                    continue;
                }

                if (status === 'completed') {
                    const emailKey = user.email?.toLowerCase();
                    if (!emailKey) {
                        this.logger.error('SendGrid job completed but user has no email; clearing job id.', { userId: user.id });
                        user.sendgrid_job_id = null;
                        await user.save();
                        continue;
                    }

                    const byEmail = await this.sendgrid.getContactsByEmail([emailKey]);
                    const contactId = byEmail[emailKey];
                    if (contactId) {
                        user.sendgrid_id = contactId;
                        user.sendgrid_job_id = null;
                        await user.save();
                    } else {
                        this.logger.error('SendGrid job completed but contact not found by email; clearing job id.', {
                            userId: user.id,
                            jobId: user.sendgrid_job_id,
                        });
                        user.sendgrid_job_id = null;
                        await user.save();
                    }
                    continue;
                }

                if (status === 'errored' || status === 'failed') {
                    this.logger.error('SendGrid import job finished with error.', {
                        userId: user.id,
                        jobId: user.sendgrid_job_id,
                        status,
                        results: job?.results,
                    });
                    user.sendgrid_job_id = null;
                    await user.save();
                    continue;
                }

                this.logger.warn('Unexpected SendGrid import job status.', { userId: user.id, status });
            } catch (error) {
                this.logger.error(`SendGrid import job sync failed for user ${user.id}.`, error);
            }
        }
    }
}
