import firebaseAdmin from 'firebase-admin';
import { ADMIN_ACCOUNT_TYPE_ID, FIRESTORE_ROOM_MESSAGES } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class ChatService {
    constructor({ logger, database, helper, keyManager, repositories }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.repositories = repositories;
        this.keyManager = keyManager;
    }

    /**
     * Create initial provider conversation (upon sign up)
     * @param {object} data
     * @param {number} data.userId
     * @returns
     */
    async createInitialProviderConversation(data) {
        const timestamp = Date.now();

        try {
            const roomsRepository = this.repositories.RoomsRepository();

            const activeKey = this.keyManager.getActiveKey();

            const encryptedData = this.keyManager.encrypt(activeKey.key, FIRESTORE_ROOM_MESSAGES.WELCOME);

            const room = await roomsRepository.create({
                collection: roomsRepository.collectionName,
                parentCollection: null,
                isGroup: false,
                name: null,
                participants: [String(data.userId)],
                lastMessage: {
                    senderId: null,
                    message: encryptedData.ciphertext,
                },
                encryptMeta: {
                    kid: activeKey.keyId,
                    iv: encryptedData.iv,
                    tag: encryptedData.tag,
                },
                createdAt: timestamp,
                updatedAt: timestamp,
            });

            const roomMessagesRepository = this.repositories.RoomMessagesRepository({ roomId: room.id });

            roomMessagesRepository.create({
                collection: roomMessagesRepository.collectionName,
                parentCollection: roomsRepository.collectionName,
                roomId: room.id,
                message: encryptedData.ciphertext,
                encryptMeta: {
                    kid: activeKey.keyId,
                    iv: encryptedData.iv,
                    tag: encryptedData.tag,
                },
                senderId: null,
                files: [],
                createdAt: timestamp,
                updatedAt: timestamp,
            });

            return room;
        } catch (error) {
            this.logger.error('Failed to initialize provider conversation.', error);

            throw new exceptions.InternalServerError('Failed to initialize provider conversation.', error);
        }
    }

    /**
     * Post chat message
     *
     * @param {object} data
     * @param {string} data.conversationId Group id
     * @param {string} data.userId Sender/User id
     * @param {message} data.message Chat message
     * @returns
     */
    async postMessage(data) {
        const roomsRepository = this.repositories.RoomsRepository();

        const timestamp = Date.now();

        try {
            const [user, room] = await Promise.all([
                this.database.models.Users.scope(['withProfile']).findOne({ where: { id: data.userId } }),
                roomsRepository.findById(data.conversationId),
            ]);

            const roomMessagesRepository = this.repositories.RoomMessagesRepository({ roomId: room.id });

            const activeKey = this.keyManager.getActiveKey();

            const encryptedData = this.keyManager.encrypt(activeKey.key, data.message);

            const [message] = await Promise.all([
                roomMessagesRepository.create({
                    collection: roomMessagesRepository.collectionName,
                    parentCollection: roomsRepository.collectionName,
                    senderId: String(data.userId),
                    message: encryptedData.ciphertext,
                    encryptMeta: {
                        kid: activeKey.keyId,
                        iv: encryptedData.iv,
                        tag: encryptedData.tag,
                    },
                    createdAt: timestamp,
                    updatedAt: timestamp,
                    files: [],
                }),
                roomsRepository.update(room.id, {
                    lastMessage: {
                        senderId: String(user.id),
                        message: encryptedData.ciphertext,
                    },
                    ...(user.account_type_id === ADMIN_ACCOUNT_TYPE_ID &&
                        room.isGroup && {
                            participants: firebaseAdmin.firestore.FieldValue.arrayUnion(String(data.userId)),
                        }),
                    encryptMeta: {
                        kid: activeKey.keyId,
                        iv: encryptedData.iv,
                        tag: encryptedData.tag,
                    },
                    updatedAt: timestamp,
                }),
            ]);

            return this.hydrateMessage(message);
        } catch (error) {
            this.logger.error('Failed to post message.', error);

            throw new exceptions.InternalServerError('Failed to post message.', error);
        }
    }

    /**
     * Get provider chat conversations
     * @param {object} data
     * @param {number=} filter.userId Conversation participant/user
     * @param {boolean=} filter.isGroup Provider or group covnersation indication
     * @param {string=} filter.nextPageId Document id where to start the next page
     * @param {number=} filter.pageItems Number of items return per page
     * @returns
     */
    async getConversations(data) {
        const roomsRepository = this.repositories.RoomsRepository();
        try {
            const options = {
                where: {
                    isGroup: data.isGroup ?? false,
                    ...(data.userId ? { participants: { 'array-contains': String(data.userId) } } : {}),
                },
                order: {
                    updatedAt: 'desc',
                    __name__: 'desc',
                },
                limit: data.pageItems + 1,
            };

            if (data.nextPageId) {
                options.startAfter = data.nextPageId;
            }

            const list = await roomsRepository.findAll(options);

            const slicedList = list.slice(0, data.pageItems);

            if (!slicedList.length) throw new exceptions.NotFound('No records found.');

            const users = await this.database.models.Users.scope(['withProfile']).findAll({
                raw: true,
                nest: true,
                where: {
                    id: [...new Set(slicedList.flatMap((l) => l.participants))],
                },
            });

            slicedList.forEach(async (l) => {
                await this.hydrateConversation(l, { users });
            });

            return {
                data: slicedList,
                next_page_id: slicedList[slicedList.length - 1].id,
                page_items: data.pageItems,
                has_next_page: list.length > data.pageItems,
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error('Failed to get conversations.', error);

            throw new exceptions.InternalServerError('Failed to get conversations.', error);
        }
    }

    /**
     * Get provider chat conversation
     * @param {string} conversationId
     * @returns
     */
    async getConversation(conversationId) {
        const roomsRepository = this.repositories.RoomsRepository();
        try {
            let conversation = await roomsRepository.findById(conversationId);

            if (!conversation) throw new exceptions.NotFound('No records found.');

            conversation = await this.hydrateConversation(conversation);

            return conversation;
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error('Failed to get conversation.', error);

            throw new exceptions.InternalServerError('Failed to get conversation.', error);
        }
    }

    /**
     * Get provider chat messages
     * @param {object} data
     * @param {string} filter.conversationId Conversation id
     * @param {string=} filter.nextPageId Document id where to start the next page
     * @param {number=} filter.pageItems Number of items return per page
     * @returns
     */
    async getMessages(data) {
        const roomMessagesRepository = this.repositories.RoomMessagesRepository({ roomId: data.conversationId });
        try {
            const options = {
                order: {
                    updatedAt: 'desc',
                    __name__: 'desc',
                },
                limit: data.pageItems + 1,
            };

            if (data.nextPageId) {
                options.startAfter = data.nextPageId;
            }

            const list = await roomMessagesRepository.findAll(options);

            const slicedList = list.slice(0, data.pageItems);

            if (!slicedList.length) throw new exceptions.NotFound('No records found.');

            slicedList.forEach(async (l) => {
                await this.hydrateMessage(l);
            });

            return {
                data: slicedList,
                next_page_id: slicedList[slicedList.length - 1].id,
                page_items: data.pageItems,
                has_next_page: list.length > data.pageItems,
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error('Failed to get conversations messages.', error);

            throw new exceptions.InternalServerError('Failed to get conversations messages.', error);
        }
    }

    /**
     * Create group chat
     *
     * @param {object} data
     * @param {number} data.userId User initiated the group creation
     * @param {string} data.name Group name
     * @returns
     */
    async createGroup(data) {
        const roomsRepository = this.repositories.RoomsRepository();

        const timestamp = Date.now();

        try {
            const activeKey = this.keyManager.getActiveKey();

            const encryptedData = this.keyManager.encrypt(
                activeKey.key,
                this.helper.replacer(FIRESTORE_ROOM_MESSAGES.GROUP_INITIAL_MESSAGE, { groupName: data.name }),
            );

            const group = await roomsRepository.create({
                collection: roomsRepository.collectionName,
                parentCollection: null,
                name: data.name,
                participants: [String(data.userId)],
                isGroup: true,
                createdAt: timestamp,
                updatedAt: timestamp,
                encryptMeta: {
                    kid: activeKey.keyId,
                    iv: encryptedData.iv,
                    tag: encryptedData.tag,
                },
                lastMessage: {
                    message: encryptedData.ciphertext,
                    senderId: null,
                },
            });

            group.lastMessage.message = this.keyManager.decrypt(
                activeKey?.key,
                group.lastMessage.message,
                group.encryptMeta?.iv,
                group.encryptMeta?.tag,
            );

            delete group.encryptMeta;

            const roomMessagesRepository = this.repositories.RoomMessagesRepository({ roomId: group.id });

            roomMessagesRepository.create({
                collection: roomMessagesRepository.collectionName,
                parentCollection: roomsRepository.collectionName,
                senderId: null,
                message: encryptedData.ciphertext,
                encryptMeta: {
                    kid: activeKey.keyId,
                    iv: encryptedData.iv,
                    tag: encryptedData.tag,
                },
                createdAt: timestamp,
                updatedAt: timestamp,
                files: [],
            });

            return group;
        } catch (error) {
            this.logger.error('Failed to remove conversation.', error);

            throw new exceptions.InternalServerError('Failed to remove conversation.', error);
        }
    }

    /**
     * Delete group chat
     *
     * @param {string} conversationId Group id
     * @returns
     */
    async deleteGroup(conversationId) {
        const roomsRepository = this.repositories.RoomsRepository();

        const roomMessagesRepository = this.repositories.RoomMessagesRepository({ roomId: conversationId });
        try {
            await roomMessagesRepository.deleteAll();

            return await roomsRepository.delete(conversationId);
        } catch (error) {
            this.logger.error('Failed to remove conversation.', error);

            throw new exceptions.InternalServerError('Failed to remove conversation.', error);
        }
    }

    /**
     * Delete group chat message
     *
     * @param {string} conversationId Group id
     * @param {string} messageId Group message id
     * @returns
     */
    async deleteGroupMessage(conversationId, messageId) {
        const roomMessagesRepository = this.repositories.RoomMessagesRepository({ roomId: conversationId });

        try {
            return await roomMessagesRepository.delete(messageId);
        } catch (error) {
            this.logger.error('Failed to remove conversation message.', error);

            throw new exceptions.InternalServerError('Failed to remove conversation message.', error);
        }
    }

    /**
     * Kick user to a group chat
     *
     * @param {string} conversationId Group id
     * @param {number} userId User/Participant to kick
     * @returns
     */
    async kickGroupParticipant(conversationId, userId) {
        const roomsRepository = this.repositories.RoomsRepository();

        try {
            return await roomsRepository.update(conversationId, {
                participants: firebaseAdmin.firestore.FieldValue.arrayRemove(String(userId)),
                updatedAt: Date.now(),
            });
        } catch (error) {
            this.logger.error('Failed to remove participant.', error);

            throw new exceptions.InternalServerError('Failed to remove participant.', error);
        }
    }

    /**
     * Join user to a group chat
     *
     * @param {string} conversationId Group id
     * @param {number} userId User/Participant going to join
     * @returns
     */
    async joinGroup(conversationId, userId) {
        const roomsRepository = this.repositories.RoomsRepository();

        try {
            return await roomsRepository.update(conversationId, {
                participants: firebaseAdmin.firestore.FieldValue.arrayUnion(String(userId)),
                updatedAt: Date.now(),
            });
        } catch (error) {
            this.logger.error('Failed to join group.', error);

            throw new exceptions.InternalServerError('Failed to join group.', error);
        }
    }

    /**
     * Hydrate conversation with related data like participants, encripted data
     *
     * @param {object} conversation
     * @param {object} data
     * @param {Users[]=} data.users Users list
     * @returns
     */
    async hydrateConversation(conversation, { users } = {}) {
        if (!users) {
            users = await this.database.models.Users.scope(['withProfile']).findAll({
                raw: true,
                nest: true,
                where: {
                    id: conversation.participants,
                },
            });
        }

        const { encryptMeta } = conversation;

        if (encryptMeta?.kid) {
            const encryptKey = this.keyManager.getKeyById(encryptMeta.kid);

            conversation.lastMessage.message = this.keyManager.decrypt(
                encryptKey?.key,
                conversation.lastMessage.message,
                encryptMeta?.iv,
                encryptMeta?.tag,
            );
        }

        delete conversation.encryptMeta;

        conversation.participants = Object.fromEntries(
            conversation.participants.map((p) => {
                const user = users.find((pf) => pf.id === Number(p));

                return [
                    p,
                    {
                        isAdmin: user?.account_type_id === ADMIN_ACCOUNT_TYPE_ID,
                        name: user?.user_profile?.name ?? 'Deleted User',
                        avatar: this.helper.generatePublicAssetUrl(user?.user_profile?.photo ?? null),
                    },
                ];
            }),
        );

        return conversation;
    }

    /**
     * Hydrate message with related data
     *
     * @param {object} message
     * @returns
     */
    async hydrateMessage(message) {
        const { encryptMeta } = message;

        if (encryptMeta?.kid) {
            const encryptKey = this.keyManager.getKeyById(encryptMeta.kid);

            message.message = this.keyManager.decrypt(encryptKey?.key, message.message, encryptMeta?.iv, encryptMeta?.tag);
        }

        delete message.encryptMeta;

        return message;
    }
}
