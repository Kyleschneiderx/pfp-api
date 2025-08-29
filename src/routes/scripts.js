import express from 'express';
import { Sequelize } from 'sequelize';
import {
    ADMIN_ACCOUNT_TYPE_ID,
    AI_ROLES,
    FIRESTORE_COLLECTIONS,
    FIRESTORE_ROOM_MESSAGES,
    PUBLISHED_PF_PLAN_STATUS_ID,
    USER_ACCOUNT_TYPE_ID,
} from '../constants/index.js';

export default ({ verifyAdmin, database, helper, fireStore, chatAiService, keyManager }) => {
    const router = express.Router();

    router.use(verifyAdmin);

    const failedMiddleware = (req, res) => {
        throw new Error('This script is expired');
    };

    router.post('/recompute-score', failedMiddleware, async (req, res) => {
        const [usersWithSurveys, surveyQuestionGroups, surveyQuestions, surveyQuestionAnswerScores] = await Promise.all([
            database.models.UserSurveyQuestionAnswers.findAll({ group: ['user_id'] }),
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
                await database.models.UserSurveyQuestionAnswerScores.destroy({ force: true, where: { user_id: user.user_id } });

                const answers = await database.models.UserSurveyQuestionAnswers.findAll({
                    where: {
                        user_id: user.user_id,
                    },
                });

                const userAnswerByGroupScores = {};

                if (!answers) {
                    return false;
                }

                answers.forEach((answer) => {
                    const questionGroupIds = surveyQuestionGroupIdsMap[answer.question_id];

                    questionGroupIds.forEach((groupId) => {
                        if (userAnswerByGroupScores[groupId]) {
                            userAnswerByGroupScores[groupId].score += answer.score;
                        } else {
                            userAnswerByGroupScores[groupId] = {
                                user_id: answer.user_id,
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

                await database.models.UserSurveyQuestionAnswerScores.bulkCreate(
                    Object.keys(userAnswerByGroupScores).map((group) => ({
                        user_id: userAnswerByGroupScores[group].user_id,
                        question_group_id: userAnswerByGroupScores[group].question_group_id,
                        score: userAnswerByGroupScores[group].score,
                        max_score: userAnswerByGroupScores[group].max_score,
                        final_score: helper.toPercent(userAnswerByGroupScores[group].final_score),
                        avg_score: helper.toPercent(userAnswerByGroupScores[group].avg_score),
                        group_weight: helper.toPercent(userAnswerByGroupScores[group].group_weight),
                    })),
                );

                return true;
            }),
        );

        return res.json({ msg: 'Done' });
    });

    router.post('/user-recommended-pf-plan', failedMiddleware, async (req, res) => {
        const users = await database.models.Users.findAll({ where: { account_type_id: USER_ACCOUNT_TYPE_ID } });

        await Promise.all(
            users.map(async (user) => {
                const [userPfPlan, userSurveyScoresSummary] = await Promise.all([
                    database.models.UserPfPlans.findOne({ where: { user_id: user.id } }),
                    database.models.UserSurveyQuestionAnswerScores.findAll({ where: { user_id: user.id }, order: [['final_score', 'DESC']] }),
                ]);

                if (!userSurveyScoresSummary) return;

                const groupScoreMap = {};

                userSurveyScoresSummary.forEach((item) => {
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
        let { count, rows } = await database.models.Users.findAndCountAll({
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
            ({ count, rows } = await database.models.Users.findAndCountAll({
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
            }));

            list.push(rows);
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

    router.post('/seed-legacy-message', failedMiddleware, async (req, res) => {
        await Promise.all(
            Array.from({ length: 10 }, (_, k) => k).map(async (e, index) => {
                const userId = String(index + 1);

                fireStore.collection(FIRESTORE_COLLECTIONS.ROOMS_AI).doc(userId).set({
                    collection: FIRESTORE_COLLECTIONS.ROOMS_AI,
                    parentCollection: null,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                });
                return Array.from({ length: 10 }, (_, k) => k).map(async (e2) => {
                    fireStore.collection(FIRESTORE_COLLECTIONS.ROOMS_AI).doc(userId).collection(FIRESTORE_COLLECTIONS.ROOMS_AI_MESSAGES).add({
                        collection: FIRESTORE_COLLECTIONS.ROOMS_AI_MESSAGES,
                        parentCollection: FIRESTORE_COLLECTIONS.ROOMS_AI,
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
            }),
        );

        return res.json({ msg: 'Done' });
    });

    router.post('/encrypt-chat-ai', async (req, res) => {
        const activeKey = keyManager.getActiveKey();
        const roomItemsPerPage = 2;

        let roomDocList = await fireStore.collection(FIRESTORE_COLLECTIONS.ROOMS_AI).orderBy('updatedAt', 'asc').limit(roomItemsPerPage).get();

        const roomList = [];
        while (roomDocList.docs.length) {
            const roomInfo = roomDocList.docs.map((r) => ({ id: r.id, ...r.data() }));

            roomList.push(roomInfo);

            const roomLastDoc = roomDocList.docs[roomDocList.docs.length - 1];

            // eslint-disable-next-line no-await-in-loop
            roomDocList = await fireStore
                .collection(FIRESTORE_COLLECTIONS.ROOMS_AI)
                .orderBy('updatedAt', 'asc')
                .startAfter(roomLastDoc)
                .limit(roomItemsPerPage)
                .get();
        }

        roomList.forEach((batch) => {
            batch.forEach(async (room) => {
                const messages = await fireStore
                    .collection(FIRESTORE_COLLECTIONS.ROOMS_AI)
                    .doc(String(room.id))
                    .collection(FIRESTORE_COLLECTIONS.ROOMS_AI_MESSAGES)
                    .orderBy('updatedAt', 'asc')
                    .get();

                const messageList = [];
                messages.docs.forEach((doc) => {
                    const docData = doc.data();
                    const docId = doc.id;

                    if (!docData.encrypt_meta) {
                        messageList.push({
                            id: docId,
                            ...docData,
                        });
                    }
                });

                if (messageList.length) {
                    await Promise.all(
                        messageList.map(async (m) => {
                            const { id, ...docData } = m;

                            const encryptedMessage = keyManager.encrypt(activeKey.key, docData.message);
                            docData.message = encryptedMessage.ciphertext;
                            docData.encrypt_meta = {
                                kid: activeKey.keyId,
                                iv: encryptedMessage.iv,
                                tag: encryptedMessage.tag,
                            };

                            return fireStore
                                .collection(FIRESTORE_COLLECTIONS.ROOMS_AI)
                                .doc(String(room.id))
                                .collection(FIRESTORE_COLLECTIONS.ROOMS_AI_MESSAGES)
                                .doc(String(m.id))
                                .set(docData);
                        }),
                    );
                }
            });
        });

        return res.json({ msg: 'Done' });
    });

    router.post('/verify-encrypt-chat-ai', failedMiddleware, async (req, res) => {
        const activeKey = keyManager.getActiveKey();
        const roomItemsPerPage = 2;

        let roomDocList = await fireStore.collection(FIRESTORE_COLLECTIONS.ROOMS_AI).orderBy('updatedAt', 'asc').limit(roomItemsPerPage).get();

        const roomList = [];
        while (roomDocList.docs.length) {
            const roomInfo = roomDocList.docs.map((r) => ({ id: r.id, ...r.data() }));

            roomList.push(roomInfo);

            const roomLastDoc = roomDocList.docs[roomDocList.docs.length - 1];

            // eslint-disable-next-line no-await-in-loop
            roomDocList = await fireStore
                .collection(FIRESTORE_COLLECTIONS.ROOMS_AI)
                .orderBy('updatedAt', 'asc')
                .startAfter(roomLastDoc)
                .limit(roomItemsPerPage)
                .get();
        }

        const messageList = [];
        roomList.forEach((batch) => {
            batch.forEach(async (room) => {
                const messages = await fireStore
                    .collection(FIRESTORE_COLLECTIONS.ROOMS_AI)
                    .doc(String(room.id))
                    .collection(FIRESTORE_COLLECTIONS.ROOMS_AI_MESSAGES)
                    .orderBy('updatedAt', 'asc')
                    .get();

                messages.docs.forEach((doc) => {
                    const docData = doc.data();
                    const docId = doc.id;
                    const { encrypt_meta: encryptMeta } = docData;
                    const encryptKey = keyManager.getKeyById(encryptMeta.kid);
                    docData.message = keyManager.decrypt(encryptKey.key, docData.message, encryptMeta.iv, encryptMeta.tag);

                    console.log(docData);
                    messageList.push({
                        id: docId,
                        ...docData,
                    });
                });
            });
        });

        return res.json({ data: messageList });
    });

    return router;
};
