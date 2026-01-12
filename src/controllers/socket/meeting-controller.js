import * as dateFns from 'date-fns';
import { ADMIN_ACCOUNT_TYPE_ID, SYSTEM_AUDITS, USER_ACCOUNT_TYPE_ID } from '../../constants/index.js';
import BaseController from './base-controller.js';

export default class MeetingController extends BaseController {
    constructor({ meetingService, logger, userService, keyManager, loggerService }) {
        super({ logger, userService });
        this.logger = logger;
        this.namespace = 'meeting';
        this.meetingService = meetingService;
        this.userService = userService;
        this.keyManager = keyManager;
        this.loggerService = loggerService;
    }

    _extractRoomId(handshake) {
        return handshake.headers?.['pfp-room-id'] ?? handshake.auth.room_id;
    }

    async _validateRoom(socket, roomId) {
        const { auth } = socket;

        if (!roomId) {
            socket.emit('server_error', this.errMsg('Room id is required'));
            return null;
        }

        const room = await this.meetingService.get({ id: roomId });
        if (!room) {
            socket.emit('server_error', this.errMsg('Meeting does not exist.'));
            return null;
        }

        if (auth.account_type_id !== ADMIN_ACCOUNT_TYPE_ID) {
            if (auth.user_id !== room.user_id) {
                socket.emit('server_error', this.errMsg('Meeting does not exist.'));
                return null;
            }
        }

        return room;
    }

    async handleOnConnect(socket) {
        await super.handleOnConnect(socket);

        const iceServers = await this.meetingService.getIceServers();

        socket.emit('ice_servers', iceServers);
    }

    async handleOnAudio(socket, data, ack) {
        try {
            const { roomId, audio, speaker } = data;

            await this.meetingService.saveMeetingAudio(roomId, audio, speaker);
        } catch (error) {
            this.logger.error('Failed to join meeting.', error);

            socket.emit('server_error', this.errMsg(error.message));
        }
    }

    async handleOnJoin(socket, data, ack) {
        try {
            const { roomId } = data;

            const { auth } = socket;

            const room = await this._validateRoom(socket, roomId);

            socket.join(room.slug);

            if (auth.account_type_id === USER_ACCOUNT_TYPE_ID && dateFns.isAfter(new Date(), new Date(room.starts_at))) {
                room.has_patient_entered = true;

                await room.save();
            }

            this.loggerService.logSystemAudit(auth.user_id, SYSTEM_AUDITS.JOIN_MEETING, {
                resource_id: room.id,
                resource_type: room.constructor.getTableName(),
            });

            if (ack) {
                ack('ok');
            }
        } catch (error) {
            this.logger.error('Failed to join meeting.', error);

            socket.emit('server_error', this.errMsg(error.message));
        }
    }

    async handleOnOffer(socket, data, ack) {
        try {
            const { auth } = socket;

            const { roomId, sdp } = data;

            const room = await this._validateRoom(socket, roomId);

            const profile = await this.userService.getUserProfile(auth.user_id);

            socket.to(room.slug).emit('offer', {
                from: profile,
                sdp: sdp,
            });

            if (ack) {
                ack('ok');
            }
        } catch (error) {
            this.logger.error('Failed to relay offer.', error);

            socket.emit('server_error', this.errMsg(error.message));
        }
    }

    async handleOnAnswer(socket, data, ack) {
        try {
            const { auth } = socket;

            const { roomId, sdp } = data;

            const room = await this._validateRoom(socket, roomId);

            const profile = await this.userService.getUserProfile(auth.user_id);

            socket.to(room.slug).emit('answer', {
                from: profile,
                sdp: sdp,
            });

            if (ack) {
                ack('ok');
            }
        } catch (error) {
            this.logger.error('Failed to relay answer.', error);

            socket.emit('server_error', this.errMsg(error.message));
        }
    }

    async handleOnCandidate(socket, data, ack) {
        try {
            const { auth } = socket;

            const { roomId, candidate } = data;

            const room = await this._validateRoom(socket, roomId);

            const profile = await this.userService.getUserProfile(auth.user_id);

            socket.to(room.slug).emit('candidate', {
                from: profile,
                candidate: candidate,
            });

            if (ack) {
                ack('ok');
            }
        } catch (error) {
            this.logger.error('Failed to relay candidate.', error);

            socket.emit('server_error', this.errMsg(error.message));
        }
    }
}
