import { FIRESTORE_COLLECTIONS } from '../../constants/index.js';
import BaseController from './base-controller.js';

export default class ChatAiController extends BaseController {
    constructor({ chatAiService, logger, userService, fireStore, keyManager, repositories }) {
        super({ logger, userService });
        this.logger = logger;
        this.namespace = 'chat-ai';
        this.chatAiService = chatAiService;
        this.userService = userService;
        this.fireStore = fireStore;
        this.keyManager = keyManager;
        this.repositories = repositories;
        this.snapshots = new Map();
    }

    handleOnSnapshot({ user }) {
        return (snapshot) => {
            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    const message = { id: change.doc.id, ...change.doc.data() };

                    if (message?.encryptMeta?.kid) {
                        const encryptKey = this.keyManager.getKeyById(message?.encryptMeta?.kid);

                        message.message = this.keyManager.decrypt(
                            encryptKey?.key,
                            message.message,
                            message.encryptMeta?.iv,
                            message.encryptMeta?.tag,
                        );
                        delete message.encryptMeta;
                    }

                    const userClients = this.clients.get(user.user_id);

                    userClients.forEach((clientSocket, clientSocketId) => {
                        if (clientSocketId !== 'account') {
                            clientSocket.emit('reply', message);
                        }
                    });
                }
            });
        };
    }

    async handleOnConnect(socket) {
        try {
            await super.handleOnConnect(socket);

            const user = socket.auth;

            if (!this.snapshots.has(user.user_id)) {
                const aiRoomMessagesRepository = this.repositories.AiRoomMessagesRepository({ roomId: String(user.user_id) });

                const unsubscribe = aiRoomMessagesRepository.listen(this.handleOnSnapshot({ user }), {
                    where: {
                        updatedAt: {
                            '>=': Date.now(),
                        },
                    },
                    order: {
                        updatedAt: 'asc',
                    },
                });

                this.snapshots.set(user.user_id, unsubscribe);
            }
        } catch (error) {
            this.logger.error('Failed on socket connection.', error);
        }
    }

    async handleOnDisconnect(socket) {
        try {
            super.handleOnDisconnect(socket);

            const user = socket.auth;

            if (!this.clients.has(user.user_id) && this.snapshots.has(user.user_id)) {
                this.snapshots.get(user.user_id)();
                this.snapshots.delete(user.user_id);
            }
        } catch (error) {
            this.logger.error('Failed on socket disconnection.', error);
        }
    }

    async handleOnMessage(socket, data, ack) {
        try {
            const aiReply = await this.chatAiService.postMessageToAiCoach({ userId: socket.auth.user_id, message: data.message });

            if (ack) {
                ack(aiReply);
            }
        } catch (error) {
            this.logger.error('Failed on socket message.', error);

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }
}
