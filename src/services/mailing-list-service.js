import { Op } from 'sequelize';
import {
    IS_PRODUCTION,
    SENDGRID_LIST_PELVIC_FLOOR_PRO_USERS,
    SENDGRID_LIST_PAYWALL_NO_TRIAL_START,
    SENDGRID_LIST_PFP_PAYING_USER,
    USER_ACCOUNT_TYPE_ID,
    // TODO: uncomment this when the paywall list automation is live
    // PREMIUM_USER_TYPE_ID,
} from '../constants/index.js';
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
        return IS_PRODUCTION;
    }

    async _getListIdByName(name) {
        try {
            return await this.sendgrid.findListIdByName(name);
        } catch (error) {
            this.logger.error('Failed to get list id by name.', error);
            throw new exceptions.InternalServerError('Failed to get list id by name.', error);
        }
    }

    async _upsertSendGridContactOnLists(user, listIds) {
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
                list_ids: listIds,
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
            this.logger.error('Failed to upsert SendGrid contact.', error);
            throw new exceptions.InternalServerError('Failed to upsert SendGrid contact.', error);
        }
    }

    async createList(options) {
        if (!this._canProceedAction()) {
            return;
        }

        try {
            const name = options?.name ?? SENDGRID_LIST_PELVIC_FLOOR_PRO_USERS;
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

    async syncEndUserMarketingListsByType(userId) {
        if (!this._canProceedAction()) {
            return;
        }

        const user = await this.database.models.Users.findOne({
            where: {
                id: userId,
            },
            include: ['user_profile'],
        });

        if (!user?.email) {
            return;
        }

        if (user.account_type_id !== USER_ACCOUNT_TYPE_ID) {
            return;
        }

        let mainId;
        // TODO: uncomment this when the paywall list automation is live
        // let paywallId;
        try {
            mainId = await this._getListIdByName(SENDGRID_LIST_PELVIC_FLOOR_PRO_USERS);
            // paywallId = await this._getListIdByName(SENDGRID_LIST_PAYWALL_NO_TRIAL_START);
        } catch {
            return;
        }

        let mainListId = mainId;
        if (!mainListId) {
            try {
                const list = await this.createList({ name: SENDGRID_LIST_PELVIC_FLOOR_PRO_USERS });
                mainListId = list?.id ?? (await this._getListIdByName(SENDGRID_LIST_PELVIC_FLOOR_PRO_USERS));
            } catch {
                return;
            }
        }

        if (!mainListId) {
            return;
        }

        // TODO: uncomment this when the paywall list automation is live
        // if (!paywallId) {
        //     this.logger.error('SendGrid paywall list id missing; skipping contact sync.', { userId });
        //     return;
        // }

        // TODO: uncomment this when the paywall list automation is live
        // const addListIds = [mainListId, paywallId];
        const addListIds = [mainListId];

        try {
            await this._upsertSendGridContactOnLists(user, addListIds);
        } catch (error) {
            this.logger.error('Failed to upsert SendGrid contact for segmentation.', error);
        }
    }

    async addContactToPayingUserList(userId) {
        if (!this._canProceedAction()) {
            return;
        }

        const user = await this.database.models.Users.findOne({
            where: {
                id: userId,
            },
            include: ['user_profile'],
        });

        if (!user?.email) {
            return;
        }

        if (user.account_type_id !== USER_ACCOUNT_TYPE_ID) {
            return;
        }

        let payingId;
        try {
            payingId = await this._getListIdByName(SENDGRID_LIST_PFP_PAYING_USER);
        } catch {
            return;
        }

        if (!payingId) {
            this.logger.error('SendGrid paying user list id missing; skipping contact add.', { userId });
            return;
        }

        try {
            await this._upsertSendGridContactOnLists(user, [payingId]);
        } catch (error) {
            this.logger.error('Failed to add SendGrid contact to paying user list.', error);
        }
    }

    async removeEndUserFromSegmentLists({ email, sendgridId, accountTypeId }) {
        if (!this._canProceedAction()) {
            return;
        }

        if (accountTypeId !== USER_ACCOUNT_TYPE_ID) {
            return;
        }

        let contactId = sendgridId;
        const emailKey = email?.toLowerCase();
        if (!contactId && emailKey) {
            try {
                const map = await this.sendgrid.getContactsByEmail([emailKey]);
                contactId = map[emailKey] ?? null;
            } catch (error) {
                this.logger.error('Failed to resolve SendGrid contact for list removal.', error);
                return;
            }
        }

        if (!contactId) {
            return;
        }

        let mainId;
        let paywallId;
        let payingId;
        try {
            mainId = await this._getListIdByName(SENDGRID_LIST_PELVIC_FLOOR_PRO_USERS);
            paywallId = await this._getListIdByName(SENDGRID_LIST_PAYWALL_NO_TRIAL_START);
            payingId = await this._getListIdByName(SENDGRID_LIST_PFP_PAYING_USER);
        } catch {
            return;
        }

        for (const listId of [mainId, paywallId, payingId].filter(Boolean)) {
            try {
                await this.sendgrid.removeContactsFromList(listId, [contactId]);
            } catch (error) {
                this.logger.error('Failed to remove user from SendGrid list on account delete.', { listId, error });
            }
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
                        await this.syncEndUserMarketingListsByType(user.id).catch((error) => {
                            this.logger.error('SendGrid post-import segmentation sync failed.', error);
                        });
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
