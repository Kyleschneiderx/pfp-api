import { get_encoding } from '@dqbd/tiktoken';
import { AI_CHAT, AI_CHAT_FREE_LIMIT, AI_ROLES, PREMIUM_USER_TYPE_ID } from '../constants/index.js';
import * as exceptions from '../exceptions/index.js';

export default class ChatAiService {
    constructor({ logger, database, openAiChat, helper, keyManager, repositories }) {
        this.database = database;
        this.logger = logger;
        this.openAiChat = openAiChat;
        this.helper = helper;
        this.keyManager = keyManager;
        this.repositories = repositories;
    }

    _estimateToken(data) {
        let tokens = 4;

        const encoding = get_encoding('cl100k_base');

        tokens += encoding.encode(data.role).length;

        tokens += encoding.encode(data.content).length;

        if (data.name) {
            tokens += encoding.encode(data.name).length;
        }

        encoding.free();

        return tokens;
    }

    _pfdiResultToPrompt(pfdiResults) {
        if (!pfdiResults) return null;

        const severityMap = [
            {
                min: 67,
                severity: 'Severe',
            },
            {
                min: 34,
                severity: 'Moderate',
            },
            {
                min: 1,
                severity: 'Mild',
            },
            {
                min: 0,
                severity: 'Normal',
            },
        ];

        let prompt = `FYI: Here’s the latest PFDI-20 summary for this user, grouped by symptoms:\n\n`;

        pfdiResults.forEach((result, index) => {
            const questions = result.group.question_ids.map((question) => `Q${question.question_id}`);
            const severity = severityMap.find((s) => result.avg_score >= s.min);
            prompt += `${index + 1}. **${result.group.description}\n - Score: ${result.avg_score}/100 (${severity.severity})\n - Related Questions: ${questions.join(',')}\n\n`;
        });

        prompt += 'Please use these results when explaining, suggesting gentle exercises, or following up.';

        return prompt;
    }

    _surveyResultToPrompt(pfdiResults) {
        if (!pfdiResults || pfdiResults.length === 0) return null;

        let prompt = `Here’s {user_name} PFDI-20 results:\n\n`;

        pfdiResults.forEach((result, index) => {
            prompt += `${index + 1}. ${result.question.question}\n Answer: ${result.yes_no === 'yes' ? result.if_yes_how_much_bother : 'no'}\n\n`;
        });

        prompt += 'Please use these results when explaining, suggesting gentle exercises, or following up.';

        return prompt;
    }

    /**
     * Create room and initial message for AI coach
     * @param {number} userId
     *
     * @throws {InternalServerError} If failed to post message
     */
    async initiateAiCoach(userId) {
        const timestamp = Date.now();

        try {
            const [aiSettings, userProfile, userSurveyRecord, surveyQuestions] = await Promise.all([
                this.database.models.AiChatSettings.findAll({}),
                this.database.models.UserProfiles.findOne({
                    where: {
                        user_id: userId,
                    },
                }),
                this.database.models.UserSurveyQuestionAnswers.findOne({
                    where: { user_id: userId },
                    order: [['id', 'DESC']],
                }),
                this.database.models.SurveyQuestions.findAll({
                    order: [['id', 'ASC']],
                }),
            ]);

            if (userSurveyRecord?.encrypt_meta?.answers) {
                userSurveyRecord.decryptData();
            }
            const questionsMap = {};
            surveyQuestions.forEach((q) => {
                questionsMap[q.id] = q;
            });

            const userSurvey = userSurveyRecord?.answers
                ? userSurveyRecord.answers
                      .map((answer) => ({
                          question_id: answer.question_id,
                          yes_no: answer.yes_no,
                          if_yes_how_much_bother: answer.if_yes_how_much_bother,
                          question: questionsMap[answer.question_id] || { question: '' },
                      }))
                      .sort((a, b) => a.question_id - b.question_id)
                : [];

            const aiSettingMap = {};

            aiSettings.forEach((setting) => {
                aiSettingMap[setting.key] = setting.value;
            });

            const aiRoomsRepository = this.repositories.AiRoomsRepository();

            const aiRoomMessagesRepository = this.repositories.AiRoomMessagesRepository({ roomId: String(userId) });

            await aiRoomMessagesRepository.deleteAll();

            await aiRoomsRepository.create(
                {
                    collection: aiRoomsRepository.collectionName,
                    parentCollection: null,
                    createdAt: timestamp,
                    updatedAt: timestamp,
                },
                { id: String(userId) },
            );

            const promptMessage = {
                role: AI_ROLES.SYSTEM,
                content: aiSettingMap.prompt,
            };

            let pfdiPromptMessages = [];
            if (userSurvey.length > 0) {
                const pfdiPrompt = this.helper.replacer(this._surveyResultToPrompt(userSurvey), { user_name: userProfile.name });

                pfdiPromptMessages.push({
                    role: AI_ROLES.USER,
                    content: pfdiPrompt,
                });
            }

            const conversation = [promptMessage, ...pfdiPromptMessages];

            const response = await this.openAiChat(
                [
                    ...conversation,
                    {
                        role: AI_ROLES.USER,
                        content: aiSettingMap.initiate_prompt,
                    },
                ],
                {
                    user: String(userId),
                },
            );

            const activeKey = this.keyManager.getActiveKey();
            const encryptedData = this.keyManager.encrypt(activeKey.key, response.choices[0]?.message?.content ?? '');
            const aiResponse = {
                collection: aiRoomMessagesRepository.collectionName,
                parentCollection: aiRoomsRepository.collectionName,
                name: AI_CHAT.COACH_NAME,
                message: encryptedData.ciphertext,
                encryptMeta: {
                    kid: activeKey.keyId,
                    iv: encryptedData.iv,
                    tag: encryptedData.tag,
                },
                senderId: null,
                role: AI_ROLES.ASSISTANT,
                tokenCount: response.usage.completion_tokens,
                files: [],
                createdAt: Date.now(),
                updatedAt: Date.now(),
            };

            aiRoomMessagesRepository.create(aiResponse);

            return aiResponse;
        } catch (error) {
            this.logger.error('Failed to initiate ai coach.', error);

            throw new exceptions.InternalServerError('Failed to initiate ai coach.', error);
        }
    }

    /**
     * Post message to AI model provider
     *
     * @param {object} data
     * @param {number} data.userId User id
     * @param {string} data.message Message from user
     *
     * @throws {InternalServerError} If failed to post message
     */
    async postMessageToAiCoach(data) {
        const timestamp = Date.now();

        const activeKey = this.keyManager.getActiveKey();

        try {
            const [aiSettings, user, userSurveyRecord, surveyQuestions] = await Promise.all([
                this.database.models.AiChatSettings.findAll({}),
                this.database.models.Users.scope(['withProfile']).findOne({
                    where: {
                        id: data.userId,
                    },
                }),
                this.database.models.UserSurveyQuestionAnswers.findOne({
                    where: { user_id: data.userId },
                    order: [['id', 'DESC']],
                }),
                this.database.models.SurveyQuestions.findAll({
                    order: [['id', 'ASC']],
                }),
            ]);

            if (userSurveyRecord?.encrypt_meta?.answers) {
                userSurveyRecord.decryptData();
            }
            const questionsMap = {};
            surveyQuestions.forEach((q) => {
                questionsMap[q.id] = q;
            });

            const userSurvey = userSurveyRecord?.answers
                ? userSurveyRecord.answers
                      .map((answer) => ({
                          question_id: answer.question_id,
                          yes_no: answer.yes_no,
                          if_yes_how_much_bother: answer.if_yes_how_much_bother,
                          question: questionsMap[answer.question_id] || { question: '' },
                      }))
                      .sort((a, b) => a.question_id - b.question_id)
                : [];

            const aiSettingMap = {};

            aiSettings.forEach((setting) => {
                aiSettingMap[setting.key] = setting.value;
            });

            const roomId = String(data.userId);

            const aiRoomsRepository = this.repositories.AiRoomsRepository();

            const aiRoomMessagesRepository = this.repositories.AiRoomMessagesRepository({ roomId: roomId });

            const messages = await aiRoomMessagesRepository.findAll({
                order: {
                    updatedAt: 'desc',
                    __name__: 'desc',
                },
                limit: 50,
            });

            let estimatedTokens = 0;

            const newMessageToken = this._estimateToken({ role: AI_ROLES.USER, content: data.message });

            estimatedTokens += newMessageToken;

            const promptMessage = {
                role: AI_ROLES.SYSTEM,
                content: aiSettingMap.prompt,
            };

            estimatedTokens += this._estimateToken(promptMessage);
            let pfdiPromptMessages = [];
            if (userSurvey.length > 0) {
                const pfdiPrompt = this.helper.replacer(this._surveyResultToPrompt(userSurvey), { user_name: user.user_profile.name });
                pfdiPromptMessages.push({
                    role: AI_ROLES.USER,
                    content: pfdiPrompt,
                });
            }
            estimatedTokens += pfdiPromptMessages.reduce((acc, message) => acc + this._estimateToken(message), 0);

            const history = [];
            let userChatCount = 0;
            messages?.forEach((message) => {
                if (estimatedTokens + message.tokenCount >= Number(aiSettings.max_tokens)) return;

                if (user.type_id !== PREMIUM_USER_TYPE_ID && message.role === AI_ROLES.USER) {
                    userChatCount += 1;
                }

                estimatedTokens += message.tokenCount;

                const { encryptMeta } = message;

                if (encryptMeta?.kid) {
                    const encryptKey = this.keyManager.getKeyById(encryptMeta?.kid);

                    message.message = this.keyManager.decrypt(encryptKey?.key, message.message, encryptMeta?.iv, encryptMeta?.tag);
                }

                history.push({ role: message.role, content: message.message });
            });

            if (user.type_id !== PREMIUM_USER_TYPE_ID && userChatCount >= AI_CHAT_FREE_LIMIT) {
                throw new exceptions.BadRequest('You have reached the free limit of chat with AI coach. Please upgrade your account to continue.');
            }

            const userEncryptedMessage = this.keyManager.encrypt(activeKey.key, data.message);

            await aiRoomMessagesRepository.create({
                collection: aiRoomMessagesRepository.collectionName,
                parentCollection: aiRoomsRepository.collectionName,
                name: user.user_profile.name,
                message: userEncryptedMessage.ciphertext,
                encryptMeta: {
                    kid: activeKey.keyId,
                    iv: userEncryptedMessage.iv,
                    tag: userEncryptedMessage.tag,
                },
                senderId: data.userId,
                role: AI_ROLES.USER,
                tokenCount: newMessageToken,
                files: [],
                createdAt: timestamp,
                updatedAt: timestamp,
            });

            history.reverse();

            const conversation = [promptMessage, ...pfdiPromptMessages, ...history];

            const response = await this.openAiChat(
                [
                    ...conversation,
                    {
                        role: AI_ROLES.USER,
                        content: data.message,
                    },
                ],
                {
                    user: String(data.userId),
                },
            );

            const aiEncryptedMessage = this.keyManager.encrypt(activeKey.key, response.choices[0]?.message?.content);
            const aiResponse = {
                collection: aiRoomMessagesRepository.collectionName,
                parentCollection: aiRoomsRepository.collectionName,
                name: AI_CHAT.COACH_NAME,
                message: aiEncryptedMessage.ciphertext,
                encryptMeta: {
                    kid: activeKey.keyId,
                    iv: aiEncryptedMessage.iv,
                    tag: aiEncryptedMessage.tag,
                },
                senderId: null,
                role: AI_ROLES.ASSISTANT,
                tokenCount: response.usage.completion_tokens,
                files: [],
                createdAt: Date.now(),
                updatedAt: Date.now(),
            };

            const message = await aiRoomMessagesRepository.create(aiResponse);

            delete aiResponse.encryptMeta;

            aiResponse.message = response.choices[0]?.message?.content;

            return { id: message.id, ...aiResponse };
        } catch (error) {
            this.logger.error('Failed to post message.', error);

            if (error instanceof exceptions.BadRequest) throw error;

            throw new exceptions.InternalServerError('Failed to post message.', error);
        }
    }

    /**
     * Get chat AI coach messages
     * @param {*} data
     * @returns
     */
    async getAiCoachMessages(data) {
        try {
            const aiRoomMessagesRepository = this.repositories.AiRoomMessagesRepository({ roomId: String(data.userId) });

            const options = {
                limit: data.pageItems + 1,
                order: {
                    updatedAt: 'desc',
                    __name__: 'desc',
                },
            };

            if (data.nextPageId) {
                options.startAfter = data.nextPageId;
            }

            const list = await aiRoomMessagesRepository.findAll(options);

            const slicedList = list.slice(0, data.pageItems);

            if (!slicedList.length) throw new exceptions.NotFound('No records found.');

            slicedList.forEach((l) => {
                const { encryptMeta } = l;

                if (encryptMeta?.kid) {
                    const encryptKey = this.keyManager.getKeyById(encryptMeta?.kid);

                    l.message = this.keyManager.decrypt(encryptKey?.key, l.message, encryptMeta?.iv, encryptMeta?.tag);
                }

                delete l.encryptMeta;
            });

            return {
                data: slicedList,
                next_page_id: slicedList[slicedList.length - 1].id,
                page_items: data.pageItems,
                has_next_page: list.length > data.pageItems,
            };
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error('Failed to get messages.', error);

            throw new exceptions.InternalServerError('Failed to get messages.', error);
        }
    }

    async deleteAiCoachConversation(userId) {
        try {
            const aiRoomsRepository = this.repositories.AiRoomsRepository();

            const aiRoomMessagesRepository = this.repositories.AiRoomMessagesRepository({ roomId: String(userId) });

            await aiRoomMessagesRepository.deleteAll();

            await aiRoomsRepository.delete(String(userId));

            this.initiateAiCoach(userId);
        } catch (error) {
            this.logger.error('Failed to reset conversation.', error);

            throw new exceptions.InternalServerError('Failed to reset conversation.', error);
        }
    }
}
