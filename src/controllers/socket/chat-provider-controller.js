import { ADMIN_ACCOUNT_TYPE_ID } from '../../constants/index.js';
import BaseController from './base-controller.js';

export default class ChatProviderController extends BaseController {
    constructor({ chatService, logger, userService, keyManager, repositories }) {
        super({ logger, userService });
        this.logger = logger;
        this.namespace = 'chat-provider';
        this.chatService = chatService;
        this.userService = userService;
        this.repositories = repositories;
        this.keyManager = keyManager;
        this.roomSnapshots = new Map();
        this.roomsUnsubscribe = null;
    }

    async handleOnConnect(socket) {
        await super.handleOnConnect(socket);

        const { auth } = socket;

        if (auth.account_type_id === ADMIN_ACCOUNT_TYPE_ID) {
            socket.join('admins');
        }

        if (socket.nsp.sockets.size <= 1 && !this.roomsUnsubscribe) {
            const roomsRepository = this.repositories.RoomsRepository();

            const onSnapshot = (snapshot) => {
                snapshot.docChanges().forEach(async (change) => {
                    if (['added', 'modified'].includes(change.type)) {
                        let conversation = { id: change.doc.id, ...change.doc.data() };

                        const clients = conversation.participants
                            .filter((p) => {
                                const account = this.clients.get(Number(p))?.get('account');

                                return account?.account_type_id !== ADMIN_ACCOUNT_TYPE_ID;
                            })
                            .map((client) => this.clients.get(client));

                        conversation = await this.chatService.hydrateConversation(conversation);

                        socket.nsp.in('admins').emit('conversation', conversation);

                        clients?.forEach((client) => {
                            client?.forEach((clientSocket, clientSocketId) => {
                                if (clientSocketId !== 'account') {
                                    clientSocket.emit('conversation', conversation);
                                }
                            });
                        });
                    }
                });
            };

            this.roomsUnsubscribe = roomsRepository.listen(onSnapshot, {
                where: {
                    isGroup: false,
                    updatedAt: {
                        '>=': Date.now(),
                    },
                },
                order: {
                    updatedAt: 'asc',
                    __name__: 'asc',
                },
            });
        }
    }

    async handleOnJoin(socket, data, ack) {
        try {
            const { roomId } = data;

            if (!roomId) {
                socket.emit('server_error', this.errMsg('Room id is required'));
                return;
            }

            const room = await this.chatService.getConversation(roomId);
            if (!room) {
                socket.emit('server_error', this.errMsg('Conversation does not exist.'));
                return;
            }

            socket.join(room.id);

            if (!this.roomSnapshots.has(room.id)) {
                const roomMessagesRepository = this.repositories.RoomMessagesRepository({ roomId: room.id });

                const onSnapshot = async (snapshot) => {
                    snapshot.docChanges().forEach(async (change) => {
                        if (change.type === 'added') {
                            let message = { id: change.doc.id, ...change.doc.data() };

                            message = await this.chatService.hydrateMessage(message);

                            socket.nsp.in(room.id).emit('reply', message);
                        }
                    });

                    if ((await socket.nsp.in(room.id).allSockets()).size === 0) {
                        const unsubscribe = this.roomSnapshots.get(room.id);

                        if (unsubscribe) unsubscribe();

                        this.roomSnapshots.delete(room.id);
                    }
                };

                this.roomSnapshots.set(
                    room.id,
                    roomMessagesRepository.listen(onSnapshot, {
                        where: {
                            updatedAt: {
                                '>=': Date.now(),
                            },
                        },
                        order: {
                            updatedAt: 'asc',
                            __name__: 'asc',
                        },
                    }),
                );
            }

            if (ack) {
                ack('ok');
            }
        } catch (error) {
            this.logger.error('Failed to join conversation.', error);

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }

    async handleOnLeave(socket, data, ack) {
        try {
            const { roomId } = data;

            if (!roomId) {
                socket.emit('server_error', this.errMsg('Room id is required'));
                return;
            }

            socket.leave(roomId);

            if ((await socket.nsp.in(roomId).allSockets()).size === 0) {
                const unsubscribe = this.roomSnapshots.get(roomId);

                if (unsubscribe) unsubscribe();

                this.roomSnapshots.delete(roomId);
            }

            if (ack) {
                ack('ok');
            }
        } catch (error) {
            this.logger.error('Failed to join conversation.', error);

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }

    async handleOnDisconnect(socket) {
        super.handleOnDisconnect(socket);

        try {
            const { auth } = socket;

            if (auth.account_type_id === ADMIN_ACCOUNT_TYPE_ID) {
                socket.leave('admins');
            }

            if (socket.nsp.sockets.size === 0) {
                if (this.roomsUnsubscribe) {
                    this.roomsUnsubscribe();
                    this.roomsUnsubscribe = null;
                }
            }
        } catch (error) {
            this.logger.error('Failed on socket disconnection.', error);
        }
    }

    async handleOnMessage(socket, data, ack) {
        try {
            const reply = await this.chatService.postMessage({
                userId: socket.auth.user_id,
                conversationId: data.conversation_id,
                message: data.message,
            });

            if (ack) {
                ack(reply);
            }
        } catch (error) {
            this.logger.error('Failed on socket message.', error);

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }
}
