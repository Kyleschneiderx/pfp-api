import { IS_PRODUCTION, PELVIC_FLOOR_PRO_MAILING_LIST_NAME } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';
import { parseFullName } from 'parse-full-name';

export default class MailingListService {
    constructor({ logger, database, klaviyo }) {
        this.database = database;
        this.logger = logger;
        this.klaviyo = klaviyo;
    }

    _canProceedAction() {
        return IS_PRODUCTION;
    }

    _transformFilter(object) {
        if (Object.keys(object).length === 0) {
            return '';
        }
        return Object.keys(object)
            .map((key) => `${object[key].op}(${key},'${object[key].value}')`)
            .join(',');
    }

    async _getListIdByName(name) {
        try {
            const existingLists = await this.klaviyo.listsApi.getLists({
                filter: this._transformFilter({ name: { op: 'equals', value: name } }),
            });

            return existingLists?.body?.data?.[0]?.id ?? null;
        } catch (error) {
            this.logger.error('Failed to get list id by name.', error);
            throw new exceptions.InternalServerError('Failed to get list id by name.', error);
        }
    }

    async _createKlaviyoProfile(user) {
        try {
            const existingProfile = await this.klaviyo.profilesApi.getProfiles({
                filter: this._transformFilter({ email: { op: 'equals', value: user.email } }),
            });
            let existingProfileId = null;
            if (existingProfile?.body?.data?.[0]?.id) {
                existingProfileId = existingProfile?.body?.data?.[0]?.id;
            }

            let userCategoryIds = user.metadata?.category_id;
            let userCategories = [];
            if (userCategoryIds) {
                try {
                    userCategoryIds = JSON.parse(userCategoryIds);
                } catch (error) {
                    // empty
                }

                userCategories = await this.database.models.SurveyQuestionGroups.findAll({
                    where: {
                        id: userCategoryIds,
                    },
                });

                userCategories = userCategories.map((category) => category.value);
            }

            const parsedFullName = parseFullName(user.user_profile?.name);
            let profile = null;
            if (existingProfileId) {
                profile = await this.klaviyo.profilesApi.updateProfile(existingProfileId, {
                    data: {
                        type: 'profile',
                        id: existingProfileId,
                        attributes: {
                            externalId: user.id,
                            properties: {
                                pfp_categories: JSON.stringify(userCategories),
                            },
                        },
                        meta: {
                            patch_properties: {
                                append: {
                                    source: 'pelvic_floor_pro',
                                    environemnt: process.env.APP_ENV,
                                    pfp_categories: JSON.stringify(userCategories),
                                },
                            },
                        },
                    },
                });
            } else {
                profile = await this.klaviyo.profilesApi.createProfile({
                    data: {
                        type: 'profile',
                        attributes: {
                            email: user.email,
                            externalId: user.id,
                            firstName: parsedFullName?.first,
                            lastName: parsedFullName?.last,
                            properties: {
                                source: 'pelvic_floor_pro',
                                environemnt: process.env.APP_ENV,
                                pfp_categories: JSON.stringify(userCategories),
                            },
                        },
                    },
                });
            }

            user.klaviyo_id = profile?.body?.data?.id ?? null;
            user.save().catch((error) => {
                this.logger.error('Failed to save klaviyo id to user.', error);
            });

            return profile;
        } catch (error) {
            console.log(error.response.data);
            this.logger.error('Failed to create klaviyo profile.', error);
            throw new exceptions.InternalServerError('Failed to create klaviyo profile.', error);
        }
    }

    /**
     * Create tag
     *
     * @param {object} options - Options
     * @param {string} options.name Tag name
     * @returns {Promise<Object>} Tag
     * @throws {InternalServerError} If failed to create tag
     */
    async createTag(options) {
        if (!this._canProceedAction()) {
            return;
        }

        try {
            const tag = await this.klaviyo.tagsApi.createTag({
                data: {
                    type: 'tag',
                    attributes: {
                        name: options?.name,
                    },
                },
            });
            console.log(tag.body);

            return tag.body.data;
        } catch (error) {
            this.logger.error('Failed to create tag.', error);
            throw new exceptions.InternalServerError('Failed to create tag.', error);
        }
    }

    /**
     * Remove tag
     *
     * @param {string} tagId Tag id
     * @returns {Promise<void>}
     * @throws {InternalServerError} If failed to remove tag
     */
    async removeTag(tagId) {
        if (!this._canProceedAction()) {
            return;
        }

        try {
            await this.klaviyo.tagsApi.deleteTag(tagId);
        } catch (error) {
            this.logger.error('Failed to remove tag.', error);
            throw new exceptions.InternalServerError('Failed to remove tag.', error);
        }
    }

    async createList(options) {
        if (!this._canProceedAction()) {
            return;
        }

        try {
            const listId = await this._getListIdByName(options?.name ?? PELVIC_FLOOR_PRO_MAILING_LIST_NAME);

            if (listId) {
                return;
            }

            const list = await this.klaviyo.listsApi.createList({
                data: {
                    type: 'list',
                    attributes: {
                        name: options?.name ?? PELVIC_FLOOR_PRO_MAILING_LIST_NAME,
                    },
                },
            });

            return list;
        } catch (error) {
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

        if (user.klaviyo_id) {
            return;
        }

        try {
            let listId = await this._getListIdByName(listName);

            if (!listId) {
                const list = await this.createList({ name: listName });
                listId = list?.body?.data?.id;
            }

            const profile = await this._createKlaviyoProfile(user);

            if (!profile) {
                return;
            }

            const profileId = profile?.body?.data?.id;

            await this.klaviyo.listsApi.addProfilesToList(listId, {
                data: [
                    {
                        type: 'profile',
                        id: profileId,
                    },
                ],
            });
        } catch (error) {
            this.logger.error('Failed to add profile to list.', error);
            throw new exceptions.InternalServerError('Failed to add profile to list.', error);
        }
    }
}
