import express from 'express';
import pLimit from 'p-limit';
import { Sequelize } from 'sequelize';
import {
    ADMIN_ACCOUNT_TYPE_ID,
    AI_ROLES,
    FIRESTORE_COLLECTIONS,
    FIRESTORE_ROOM_MESSAGES,
    PUBLISHED_PF_PLAN_STATUS_ID,
    USER_ACCOUNT_TYPE_ID,
} from '../constants/index.js';

export default ({ verifyAdmin, database, helper, fireStore, chatAiService, keyManager, repositories }) => {
    const router = express.Router();

    router.use(verifyAdmin);

    const failedMiddleware = (req, res) => {
        throw new Error('This script is expired');
    };

    router.post('/recompute-score', failedMiddleware, async (req, res) => {
        const [usersWithSurveys, surveyQuestionGroups, surveyQuestions, surveyQuestionAnswerScores] = await Promise.all([
            database.models.UserSurveyQuestionAnswers.findAll({ attributes: ['user_id'], group: ['user_id'] }),
            database.models.SurveyQuestionGroups.findAll({
                include: { model: database.models.SurveyQuestionGroupIds, as: 'question_ids', separate: true },
            }),
            database.models.SurveyQuestions.findAll({
                include: [{ model: database.models.SurveyQuestionGroupIds, as: 'group_ids' }],
            }),
            database.models.SurveyQuestionAnswerScores.findAll({}),
        ]);

        const surveyQuestionGroupMap = {};

        let maxQuestionBinded = 0;

        const maxScore = 4;

        surveyQuestionGroups.forEach((item) => {
            surveyQuestionGroupMap[item.id] = item;

            if (item.question_ids.length > maxQuestionBinded) {
                maxQuestionBinded = item.question_ids.length;
            }
        });

        const surveyQuestionGroupIdsMap = {};

        surveyQuestions.forEach((item) => {
            surveyQuestionGroupIdsMap[item.id] = item.group_ids.map((groupId) => groupId.group_id);
        });

        const answerScoreMap = {};

        surveyQuestionAnswerScores.forEach((item) => {
            answerScoreMap[item.key] = item.score;
        });

        await Promise.all(
            usersWithSurveys.map(async (user) => {
                const userSurveyRecord = await database.models.UserSurveyQuestionAnswers.findOne({
                    where: { user_id: user.user_id },
                    order: [['id', 'DESC']],
                });

                if (userSurveyRecord?.encrypt_meta?.answers) {
                    userSurveyRecord.decryptData();
                }
                if (!userSurveyRecord?.answers || !Array.isArray(userSurveyRecord.answers)) {
                    return false;
                }

                const userAnswerByGroupScores = {};

                userSurveyRecord.answers.forEach((answer) => {
                    const questionGroupIds = surveyQuestionGroupIdsMap[answer.question_id];

                    questionGroupIds.forEach((groupId) => {
                        if (userAnswerByGroupScores[groupId]) {
                            userAnswerByGroupScores[groupId].score += answer.score;
                        } else {
                            userAnswerByGroupScores[groupId] = {
                                question_group_id: groupId,
                                score: answer.score,
                                group_weight: surveyQuestionGroupMap[groupId].question_ids.length / maxQuestionBinded,
                                max_score: surveyQuestionGroupMap[groupId].question_ids.length * maxScore,
                                final_score: 0,
                                avg_score: 0,
                            };
                        }
                        userAnswerByGroupScores[groupId].avg_score =
                            userAnswerByGroupScores[groupId].score / userAnswerByGroupScores[groupId].max_score;
                        userAnswerByGroupScores[groupId].final_score =
                            userAnswerByGroupScores[groupId].avg_score * userAnswerByGroupScores[groupId].group_weight;
                    });
                });

                const scoresArray = Object.keys(userAnswerByGroupScores).map((groupId) => ({
                    question_group_id: parseInt(groupId, 10),
                    score: userAnswerByGroupScores[groupId].score,
                    max_score: userAnswerByGroupScores[groupId].max_score,
                    final_score: helper.toPercent(userAnswerByGroupScores[groupId].final_score),
                    avg_score: helper.toPercent(userAnswerByGroupScores[groupId].avg_score),
                    group_weight: helper.toPercent(userAnswerByGroupScores[groupId].group_weight),
                }));

                await database.models.UserSurveyQuestionAnswers.update({ scores: scoresArray }, { where: { id: userSurveyRecord.id } });

                return true;
            }),
        );

        return res.json({ msg: 'Done' });
    });

    router.post('/migrate-user-survey-answers-encrypt', async (req, res) => {
        const rows = await database.models.UserSurveyQuestionAnswers.findAll({
            where: { answers: { [Sequelize.Op.ne]: null } },
            attributes: ['id', 'answers', 'encrypt_meta'],
        });
        const legacy = rows.filter((r) => !r.encrypt_meta?.answers);
        if (!legacy.length) {
            return res.json({ msg: 'No legacy rows to migrate', migrated: 0 });
        }
        const activeKey = keyManager.getActiveKey();
        if (!activeKey) throw new Error('No active encrypt key found');
        await Promise.all(
            legacy.map(async (row) => {
                const answersVal = row.answers;
                const answersString = typeof answersVal === 'string' ? answersVal : JSON.stringify(answersVal ?? []);
                const encrypted = keyManager.encrypt(activeKey.key, Buffer.from(answersString, 'utf8'));
                const encryptMeta = { ...(row.encrypt_meta || {}), answers: { kid: activeKey.keyId, iv: encrypted.iv, tag: encrypted.tag } };
                await database.models.UserSurveyQuestionAnswers.update(
                    { answers: encrypted.ciphertext, encrypt_meta: encryptMeta },
                    { where: { id: row.id } },
                );
            }),
        );
        return res.json({ msg: 'Done', migrated: legacy.length });
    });

    router.post('/user-recommended-pf-plan', failedMiddleware, async (req, res) => {
        const users = await database.models.Users.findAll({ where: { account_type_id: USER_ACCOUNT_TYPE_ID } });

        await Promise.all(
            users.map(async (user) => {
                const [userPfPlan, userSurveyRecord] = await Promise.all([
                    database.models.UserPfPlans.findOne({ where: { user_id: user.id } }),
                    database.models.UserSurveyQuestionAnswers.findOne({
                        where: { user_id: user.id },
                        order: [['id', 'DESC']],
                    }),
                ]);

                if (!userSurveyRecord?.scores || !Array.isArray(userSurveyRecord.scores)) return;

                const groupScoreMap = {};

                userSurveyRecord.scores
                    .sort((a, b) => b.final_score - a.final_score)
                    .forEach((item) => {
                        groupScoreMap[item.question_group_id] = item.avg_score;
                    });

                const highestScore = Math.max(...Object.values(groupScoreMap));

                if (!userPfPlan) {
                    const surveyQuestionGroups = await database.models.SurveyQuestionGroups.findAll({
                        include: { model: database.models.SurveyQuestionGroupIds, as: 'question_ids', separate: true },
                    });

                    const recommendPfPlan = await database.models.PfPlans.scope([
                        {
                            method: [
                                'withCategories',
                                {
                                    where: {
                                        id:
                                            highestScore === 0
                                                ? surveyQuestionGroups.filter((group) => group.question_ids.length === 0).map((group) => group.id)
                                                : Object.entries(groupScoreMap)
                                                      .filter(([, score]) => score === highestScore)
                                                      .map(([key]) => key),
                                    },
                                    required: true,
                                },
                            ],
                        },
                        { method: ['defaultOrder', database.literal(`RAND()`)] },
                    ]).findOne({
                        nest: true,
                        subQuery: false,
                        where: { status_id: PUBLISHED_PF_PLAN_STATUS_ID, is_custom: true, user_id: null },
                    });

                    if (recommendPfPlan) {
                        await database.models.UserRecommendedPfPlans.create({
                            user_id: user.id,
                            pf_plan_id: recommendPfPlan.id,
                        });
                    }
                }
            }),
        );

        return res.json({ msg: 'Done' });
    });

    router.post('/users-migrate-firestore', failedMiddleware, async (req, res) => {
        const users = await database.models.Users.findAll({
            include: [
                {
                    model: database.models.UserProfiles,
                    as: 'user_profile',
                },
            ],
        });

        await Promise.all(
            users.map(async (user) => {
                const timestamp = Date.now();

                const isAdmin = user.account_type_id === ADMIN_ACCOUNT_TYPE_ID;

                fireStore
                    .collection(FIRESTORE_COLLECTIONS.USERS)
                    .doc(String(user.id))
                    .set({
                        name: user.user_profile?.name ?? 'Guest',
                        email: user?.email,
                        avatar: helper.generatePublicAssetUrl(user.user_profile?.photo) ?? null,
                        isAdmin: isAdmin,
                        online: true,
                    });

                if (!isAdmin) {
                    const room = await fireStore.collection(FIRESTORE_COLLECTIONS.ROOMS).add({
                        collection: FIRESTORE_COLLECTIONS.ROOMS,
                        parentCollection: null,
                        isGroup: false,
                        name: null,
                        participants: [String(user.id)],
                        lastMessage: {
                            senderId: null,
                            message: FIRESTORE_ROOM_MESSAGES.WELCOME,
                            name: 'System',
                        },
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    });

                    fireStore.collection(FIRESTORE_COLLECTIONS.ROOMS).doc(room.id).collection(FIRESTORE_COLLECTIONS.MESSAGES).add({
                        collection: FIRESTORE_COLLECTIONS.MESSAGES,
                        parentCollection: FIRESTORE_COLLECTIONS.ROOMS,
                        name: 'System',
                        message: FIRESTORE_ROOM_MESSAGES.WELCOME,
                        senderId: null,
                        avatar: null,
                        files: [],
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    });
                }
            }),
        );

        return res.json({ msg: 'Done' });
    });

    router.post('/users-aichat-initiate', failedMiddleware, async (req, res) => {
        const itemsPerPage = 50;
        let page = 1;
        const list = [];
        const { count, rows } = await database.models.Users.findAndCountAll({
            raw: true,
            limit: itemsPerPage,
            offset: page * itemsPerPage - itemsPerPage,
            where: {
                id: {
                    [Sequelize.Op.in]: Sequelize.literal(
                        `(${database.dialect.queryGenerator
                            .selectQuery('user_survey_question_answers', {
                                attributes: ['user_id'],
                                group: ['user_id'],
                            })
                            .slice(0, -1)})`,
                    ),
                },
            },
        });

        const maxPage = Math.ceil(count / itemsPerPage);

        list.push(rows);

        while (page < maxPage) {
            page += 1;
            // eslint-disable-next-line no-await-in-loop
            const result = await database.models.Users.findAndCountAll({
                raw: true,
                limit: itemsPerPage,
                offset: page * itemsPerPage - itemsPerPage,
                where: {
                    id: {
                        [Sequelize.Op.in]: Sequelize.literal(
                            `(${database.dialect.queryGenerator
                                .selectQuery('user_survey_question_answers', {
                                    attributes: ['user_id'],
                                    group: ['user_id'],
                                })
                                .slice(0, -1)})`,
                        ),
                    },
                },
            });

            list.push(result.rows);
        }

        list.forEach(async (users) => {
            await Promise.all(
                users.map(async (user) => {
                    await chatAiService.initiateAiCoach(user.id);
                }),
            );
        });

        return res.json({ msg: 'Done' });
    });

    router.post('/seed-legacy-message', async (req, res) => {
        const aiRoomsRepository = repositories.AiRoomsRepository();

        await Promise.all(
            Array.from({ length: 10 }, (_, k) => k).map(async (e, index) => {
                const userId = String(index + 1);

                await aiRoomsRepository.create(
                    {
                        collection: aiRoomsRepository.collectionName,
                        parentCollection: null,
                        createdAt: Date.now(),
                        updatedAt: Date.now(),
                    },
                    { id: userId, isRaw: true },
                );

                const aiRoomMessagesRepository = repositories.AiRoomMessagesRepository({ roomId: userId });

                const batch = aiRoomMessagesRepository.firestore.batch();

                Array.from({ length: 10 }, (_, k) => k).forEach(async (e2) => {
                    batch.set(aiRoomMessagesRepository.collection.doc(), {
                        collection: aiRoomMessagesRepository.collectionName,
                        parentCollection: aiRoomsRepository.collectionName,
                        name: 'Premium',
                        message: 'seeded text',
                        senderId: userId,
                        role: AI_ROLES.USER,
                        tokenCount: 500,
                        files: [],
                        createdAt: Date.now(),
                        updatedAt: Date.now(),
                    });
                });

                await batch.commit();
            }),
        );

        return res.json({ msg: 'Done' });
    });

    router.post('/encrypt-chat-ai', async (req, res) => {
        const activeKey = keyManager.getActiveKey();
        const roomItemsPerPage = 2;

        const aiRoomsRepository = repositories.AiRoomsRepository();

        let roomDocList = await aiRoomsRepository.findAll({
            limit: roomItemsPerPage,
            order: { updatedAt: 'asc' },
        });

        const roomList = [];
        while (roomDocList.length) {
            roomList.push(roomDocList);

            const roomLastDoc = roomDocList[roomDocList.length - 1];

            // eslint-disable-next-line no-await-in-loop
            roomDocList = await aiRoomsRepository.findAll({
                limit: roomItemsPerPage,
                order: { updatedAt: 'asc' },
                startAfter: roomLastDoc.id,
            });
        }

        roomList.forEach((roomBatch) => {
            roomBatch.forEach(async (room) => {
                const aiRoomMessagesRepository = repositories.AiRoomMessagesRepository({ roomId: String(room.id) });

                const messages = await aiRoomMessagesRepository.findAll({
                    order: { updatedAt: 'desc' },
                    isRaw: true,
                });

                if (messages.docs.length) {
                    const batch = aiRoomMessagesRepository.firestore.batch();

                    messages.docs.forEach((message) => {
                        const docData = message.data();

                        const encryptedMessage = keyManager.encrypt(activeKey.key, docData.message);
                        docData.message = encryptedMessage.ciphertext;
                        docData.encryptMeta = {
                            kid: activeKey.keyId,
                            iv: encryptedMessage.iv,
                            tag: encryptedMessage.tag,
                        };

                        batch.set(message.ref, docData);
                    });

                    await batch.commit();
                }
            });
        });

        return res.json({ msg: 'Done' });
    });

    router.post('/verify-encrypt-chat-ai', async (req, res) => {
        const roomItemsPerPage = 2;

        const aiRoomsRepository = repositories.AiRoomsRepository();

        let roomDocList = await aiRoomsRepository.findAll({
            limit: roomItemsPerPage,
            order: { updatedAt: 'asc' },
        });

        const roomList = [];
        while (roomDocList.length) {
            roomList.push(roomDocList);

            const roomLastDoc = roomDocList[roomDocList.length - 1];

            // eslint-disable-next-line no-await-in-loop
            roomDocList = await aiRoomsRepository.findAll({
                limit: roomItemsPerPage,
                order: { updatedAt: 'asc' },
                startAfter: roomLastDoc.id,
            });
        }

        let messageList = [];
        roomList.forEach((batch) => {
            batch.forEach(async (room) => {
                const aiRoomMessagesRepository = repositories.AiRoomMessagesRepository({ roomId: String(room.id) });

                const messages = await aiRoomMessagesRepository.findAll({ order: { updatedAt: 'asc' } });

                console.log(messages);

                messages.forEach((doc) => {
                    const { encryptMeta } = doc;
                    const encryptKey = keyManager.getKeyById(encryptMeta.kid);
                    doc.message = keyManager.decrypt(encryptKey?.key, doc.message, encryptMeta?.iv, encryptMeta?.tag);
                });

                messageList = [...messageList, ...messages];
            });
        });

        return res.json({ data: messageList });
    });

    router.post('/seed-general-chat', async (req, res) => {
        const users = await database.models.Users.findAll({
            include: [
                {
                    model: database.models.UserProfiles,
                    as: 'user_profile',
                },
            ],
        });

        const roomsRepository = repositories.RoomsRepository();

        const activeKey = keyManager.getActiveKey();

        await Promise.all(
            users.map(async (user) => {
                const timestamp = Date.now();

                const isAdmin = user.account_type_id === ADMIN_ACCOUNT_TYPE_ID;

                if (!isAdmin) {
                    const encryptedData = keyManager.encrypt(activeKey.key, FIRESTORE_ROOM_MESSAGES.WELCOME);

                    const room = await roomsRepository.create({
                        collection: roomsRepository.collectionName,
                        parentCollection: null,
                        isGroup: false,
                        lastMessage: {
                            senderId: null,
                            message: encryptedData.ciphertext,
                        },
                        encryptMeta: {
                            kid: activeKey.keyId,
                            iv: encryptedData.iv,
                            tag: encryptedData.tag,
                        },
                        name: null,
                        participants: [String(user.id)],
                        createdAt: timestamp,
                        updatedAt: timestamp,
                    });

                    const roomMessagesRepository = repositories.RoomMessagesRepository({ roomId: room.id });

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
                }
            }),
        );

        return res.json({ msg: 'Done' });
    });

    router.post('/assign-roles', async (req, res) => {
        const count = await database.models.Users.count();
        const items = 100;
        const maxPage = Math.ceil(count / items);
        const limit = pLimit(10);

        console.log(`Total: ${count}`);
        console.log(`Pages: ${maxPage}`);

        await Promise.all(
            Array.from({ length: maxPage }, (_, k) => k + 1).map((e, index) =>
                limit(async () => {
                    console.log(`Processing page ${index + 1} of ${maxPage}`);
                    const users = await database.models.Users.findAll({
                        attributes: ['id', 'account_type_id'],
                        limit: items,
                        offset: index * items,
                    });

                    await database.models.UserRoles.bulkCreate(
                        (
                            await Promise.all(
                                users.map(async (u) => {
                                    if (await database.models.UserRoles.count({ where: { user_id: u.id } })) {
                                        return [];
                                    }
                                    return { user_id: u.id, role_id: u.account_type_id };
                                }),
                            )
                        ).flat(),
                    );
                }),
            ),
        );

        return res.json({ msg: 'Done!' });
    });


    return router;
};
