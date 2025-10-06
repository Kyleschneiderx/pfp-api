import * as fs from 'fs';
import BaseController from './base-controller.js';

export default class MeetingController extends BaseController {
    constructor({ meetingService, logger, userService, keyManager }) {
        super({ logger, userService });
        this.logger = logger;
        this.namespace = 'meeting';
        this.meetingService = meetingService;
        this.userService = userService;
        this.keyManager = keyManager;
    }

    // Utility: Write WAV header
    writeWavHeader(dataLength) {
        const header = Buffer.alloc(44);
        const sampleRate = 16000;
        const channels = 1;

        // RIFF identifier 'RIFF'
        header.write('RIFF', 0);
        // RIFF chunk length
        header.writeUInt32LE(36 + dataLength, 4);
        // RIFF type 'WAVE'
        header.write('WAVE', 8);
        // Format chunk identifier 'fmt '
        header.write('fmt ', 12);
        // Format chunk length
        header.writeUInt32LE(16, 16);
        // Audio format (1 = PCM)
        header.writeUInt16LE(1, 20);
        // Number of channels
        header.writeUInt16LE(channels, 22);
        // Sample rate
        header.writeUInt32LE(sampleRate, 24);
        // Byte rate (sample rate * block align)
        header.writeUInt32LE(sampleRate * channels * 2, 28);
        // Block align (channels * bytes per sample)
        header.writeUInt16LE(channels * 2, 32);
        // Bits per sample
        header.writeUInt16LE(16, 34);
        // Data chunk identifier 'data'
        header.write('data', 36);
        // Data chunk length
        header.writeUInt32LE(dataLength, 40);

        return header;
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

        const room = await this.meetingService.getMeetingById(roomId);
        if (!room) {
            socket.emit('server_error', this.errMsg('Meeting does not exist.'));
            return null;
        }

        if (auth.user_id !== room.user_id && auth.user_id !== room.schedule.user_id) {
            socket.emit('server_error', this.errMsg('Meeting does not exist.'));
            return null;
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
            // console.log('audio', audio);
            // const header = this.writeWavHeader(data.length);
            // fs.writeFileSync(`./${Date.now()}.wav`, Buffer.concat([header, data]));
            await this.meetingService.saveMeetingAudio(roomId, audio, speaker);
        } catch (error) {
            this.logger.error('Failed to join meeting.', error);

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }

    async handleOnJoin(socket, data, ack) {
        try {
            const { roomId } = data;

            const room = this._validateRoom(socket, roomId);

            socket.join(room.slug);

            if (ack) {
                ack('ok');
            }
        } catch (error) {
            this.logger.error('Failed to join meeting.', error);

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }

    async handleOnOffer(socket, data, ack) {
        try {
            const { auth } = socket;

            const { roomId, sdp } = data;

            const room = this._validateRoom(socket, roomId);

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

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }

    async handleOnAnswer(socket, data, ack) {
        try {
            const { auth } = socket;

            const { roomId, sdp } = data;

            const room = this._validateRoom(socket, roomId);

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

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }

    async handleOnCandidate(socket, data, ack) {
        try {
            const { auth } = socket;

            const { roomId, candidate } = data;

            const room = this._validateRoom(socket, roomId);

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

            socket.emit('server_error', this.errMsg(JSON.parse(error.message)));
        }
    }
}
