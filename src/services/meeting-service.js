/* eslint-disable no-await-in-loop */
/* eslint-disable no-restricted-syntax */
import { Sequelize } from 'sequelize';
import { v7 as uuid } from 'uuid';
import * as fs from 'fs';
import { Visibility } from '@flystorage/file-storage';
import * as dateFns from 'date-fns';
import * as exceptions from '../exceptions/index.js';
import { CANCELED_STATUS_ID, COMPLETE_STATUS_ID, INCOMPLETE_STATUS_ID, MEETING_AUDIO_PATH, UPCOMING_STATUS_ID } from '../constants/index.js';

export default class MeetingService {
    constructor({ logger, database, helper, keyManager, twilio, awsStorage, openai, stripe }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.keyManager = keyManager;
        this.twilio = twilio;
        this.awsStorage = awsStorage;
        this.openai = openai;
        this.stripe = stripe;
    }

    async _transcribeAudio(meeting) {
        try {
            if (!(await this.awsStorage.directoryExists(`${MEETING_AUDIO_PATH}/${meeting.slug}`))) {
                return;
            }

            const providerAudioFiles = await this.awsStorage.list(`${MEETING_AUDIO_PATH}/${meeting.slug}/provider`).toArray();

            for (const file of providerAudioFiles) {
                console.log(file);
                let audio = await this.awsStorage.readToString(file.path);
                try {
                    audio = JSON.parse(audio);
                } catch (e) {
                    /** empty */
                }
                const audioFileEncryptKey = audio?.encryptMeta ? this.keyManager.getKeyById(audio.encryptMeta.kid) : null;
                console.log('decrypting audio');
                const decryptedAudio = this.keyManager.decrypt(audioFileEncryptKey.key, audio.buffer, audio?.encryptMeta.iv, audio?.encryptMeta.tag);
                console.log('requesting transcription');
                const filepath = `./provider/${Date.now()}.wav`;
                fs.writeFileSync(filepath, Buffer.from(decryptedAudio, 'hex'));
                // const virtualFile = new File([Buffer.from(decryptedAudio, 'hex')], 'audio.wav', { type: 'audio/wav' });
                // const trans = await this.openai.audio.transcriptions.create({
                //     file: virtualFile,
                //     model: process.env.OPENAI_TRANSCRIPTION_MODEL,
                //     response_format: 'verbose_json',
                //     timestamp_granularities: ['segment'],
                // });
                // console.log(trans);
            }

            const patientAudioFiles = await this.awsStorage.list(`${MEETING_AUDIO_PATH}/${meeting.slug}/patient`).toArray();

            for (const file of patientAudioFiles) {
                console.log(file);
                let audio = await this.awsStorage.readToString(file.path);
                try {
                    audio = JSON.parse(audio);
                } catch (e) {
                    /** empty */
                }
                const audioFileEncryptKey = audio?.encryptMeta ? this.keyManager.getKeyById(audio.encryptMeta.kid) : null;
                console.log('decrypting audio');
                const decryptedAudio = this.keyManager.decrypt(audioFileEncryptKey.key, audio.buffer, audio?.encryptMeta.iv, audio?.encryptMeta.tag);
                console.log('requesting transcription');
                const filepath = `./patient/${Date.now()}.wav`;
                fs.writeFileSync(filepath, Buffer.from(decryptedAudio, 'hex'));
                // const virtualFile = new File([Buffer.from(decryptedAudio, 'hex')], 'audio.wav', { type: 'audio/wav' });
                // const trans = await this.openai.audio.transcriptions.create({
                //     file: virtualFile,
                //     model: process.env.OPENAI_TRANSCRIPTION_MODEL,
                //     response_format: 'verbose_json',
                //     timestamp_granularities: ['segment'],
                // });
                // console.log(trans);
            }

            // const audioFileEncryptKey = encryptMeta?.audio_file ? this.keyManager.getKeyById(encryptMeta.audio_file.kid) : null;
            // if (audioFileEncryptKey) {
            //     let audio = await this.awsStorage.readToString(`${MEETING_AUDIO_PATH}/${meeting.slug}.wav`);
            //     audio = this.keyManager.decrypt(audioFileEncryptKey.key, audio, encryptMeta.audio_file.iv, encryptMeta.audio_file.tag);
            //     fs.writeFileSync(`./${Date.now()}.wav`, Buffer.from(audio, 'hex'));
            // }
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to transcribe', error);
        }
    }

    /**
     * Create schedule
     *
     * @param {object} data
     * @param {string} data.userId User id
     * @param {string} data.scheduleId Schedule id
     * @param {string} data.stripePriceId Stripe price id
     * @param {string} data.startsAt Meeting start date
     * @returns {Promise<Meetings>} Meetings model instance
     * @throws {InternalServerError} If failed to create meeting
     */
    async createMeeting(data) {
        try {
            const schedule = await this.database.models.Schedules.findOne({
                attributes: { exclude: ['deleted_at'] },
                where: { id: data.scheduleId },
            });

            const price = await this.stripe.prices.retrieve(data.stripePriceId);

            const duration = Number(price.metadata.duration ?? 0);

            const hasConflictSlot = await this.database.models.Meetings.count({
                where: {
                    [Sequelize.Op.or]: {
                        starts_at: {
                            [Sequelize.Op.gte]: data.startsAt,
                            [Sequelize.Op.lte]: dateFns.addMinutes(data.startsAt, duration),
                        },
                        ends_at: {
                            [Sequelize.Op.gt]: data.startsAt,
                            [Sequelize.Op.lt]: dateFns.addMinutes(data.startsAt, duration),
                        },
                    },
                },
            });
            if (hasConflictSlot) {
                throw new exceptions.Conflict('Time slot already booked. Try to look for another available slot.');
            }

            const meeting = await this.database.models.Meetings.create({
                user_id: data.userId,
                schedule_id: schedule.id,
                slug: uuid(),
                duration: duration,
                timezone: schedule.timezone,
                status_id: UPCOMING_STATUS_ID,
                stripe_price_id: data.stripePriceId,
                starts_at: data.startsAt,
                ends_at: dateFns.addMinutes(data.startsAt, schedule.duration),
            });

            meeting.setDataValue('schedule', schedule);

            return meeting;
        } catch (error) {
            if (error instanceof exceptions.Conflict) {
                throw error;
            }

            this.logger.error('Failed to create meeting.', error);

            throw new exceptions.InternalServerError('Failed to create meeting', error);
        }
    }

    /**
     * Get meeting list
     *
     * @param {object} filter
     * @param {string=} filter.userId Meeting user id
     * @param {string=} filter.search Meeting searchable (schedule name, user name, user email, etc...)
     * @param {number=} filter.scheduleId Schedule id
     * @param {number=} filter.statusId Status id
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.pageItems Number of items return per page
     * @returns {Promise<{
     * data: Schedules[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Schedules instance and pagination details
     * @throws {InternalServerError} If failed to get schedule list
     * @throws {NotFoundError} If no records found
     */
    async getMeetingList(filter) {
        const options = {
            nest: true,
            subQuery: false,
            limit: filter.pageItems,
            offset: filter.page * filter.pageItems - filter.pageItems,
            attributes: {
                exclude: ['deleted_at'],
            },
            order: [['id', 'DESC']],
            where: {
                ...(filter.userId && { user_id: filter.userId }),
                ...(filter.search && {
                    [Sequelize.Op.or]: {
                        '$schedule.name$': { [Sequelize.Op.like]: `%${filter.search}%` },
                        '$user.user_profile.name$': { [Sequelize.Op.like]: `%${filter.search}%` },
                        '$user.email$': { [Sequelize.Op.like]: `%${filter.search}%` },
                    },
                }),
                ...(filter.name && { name: { [Sequelize.Op.like]: `%${filter.name}%` } }),
                ...(filter.slug && { slug: filter.slug }),
                ...(filter.scheduleId && { schedule_id: filter.scheduleId }),
                ...(filter.statusId && { status_id: filter.statusId }),
                ...(filter.startsAt && { starts_at: { [Sequelize.Op.gte]: filter.startsAt } }),
                ...(filter.startsAt && filter.endsAt && { ends_at: { [Sequelize.Op.lte]: filter.endsAt } }),
                ...(filter.meetingDate && {
                    starts_at: {
                        [Sequelize.Op.gte]: `${filter.meetingDate}T00:00:00.000Z`,
                        [Sequelize.Op.lte]: `${filter.meetingDate}T23:59:59.000Z`,
                    },
                }),
            },
        };

        if (filter.sort !== undefined) {
            options.order = this.helper.parseSortList(
                filter.sort,
                {
                    id: undefined,
                    name: undefined,
                    starts_at: undefined,
                    ends_at: undefined,
                },
                this.database,
            );
        }

        let count;
        let rows;
        try {
            ({ count, rows } = await this.database.models.Meetings.scope([
                { method: ['withSchedule', { passScope: 'withProfile' }] },
                'withProfile',
                'withStatus',
            ]).findAndCountAll(options));
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meetings', error);
        }

        if (!rows.length) throw new exceptions.NotFound('No records found.');

        rows.forEach((row) => {
            const encryptMeta = row.encrypt_meta;

            const cancelNoteEncryptKey = encryptMeta?.cancel_note ? this.keyManager.getKeyById(encryptMeta.cancel_note.kid) : null;

            const soapNotesEncryptKey = encryptMeta?.soap_notes ? this.keyManager.getKeyById(encryptMeta.soap_notes.kid) : null;

            row.user_profile.photo = this.helper.generatePublicAssetUrl(row.user_profile.photo);

            row.schedule.user_profile.photo = this.helper.generatePublicAssetUrl(row.schedule.user_profile.photo);

            row.dataValues.soap_notes = soapNotesEncryptKey
                ? this.keyManager.decrypt(soapNotesEncryptKey.key, row.soap_notes, encryptMeta.soap_notes.iv, encryptMeta.soap_notes.tag)
                : row.soap_notes;

            try {
                row.dataValues.soap_notes = JSON.parse(row.dataValues.soap_notes);
            } catch (e) {
                /** empty */
            }

            row.dataValues.cancel_note = cancelNoteEncryptKey
                ? this.keyManager.decrypt(cancelNoteEncryptKey.key, row.cancel_note, encryptMeta.cancel_note.iv, encryptMeta.cancel_note.tag)
                : row.cancel_note;

            delete row.dataValues.encrypt_meta;
        });

        return {
            data: rows,
            page: filter.page,
            page_items: filter.pageItems,
            max_page: Math.ceil(count / filter.pageItems),
        };
    }

    /**
     * Get meeting by id
     *
     * @param {number} id Meeting id/slug
     * @returns {Promise<Meetings>} Meeting instance
     * @throws {InternalServerError} If failed to get meeting
     */
    async getMeetingById(id) {
        try {
            const meeting = await this.database.models.Meetings.scope([
                { method: ['withSchedule', { passScope: 'withProfile' }] },
                'withProfile',
                'withStatus',
            ]).findOne({
                nest: true,
                subQuery: false,
                attributes: {
                    exclude: ['deleted_at'],
                },
                where: {
                    [Sequelize.Op.or]: {
                        id: id,
                        slug: id,
                    },
                },
            });

            meeting.user_profile.photo = this.helper.generatePublicAssetUrl(meeting.user_profile.photo);

            meeting.schedule.user_profile.photo = this.helper.generatePublicAssetUrl(meeting.schedule.user_profile.photo);

            const encryptMeta = meeting.encrypt_meta;

            const cancelNoteEncryptKey = encryptMeta?.cancel_note ? this.keyManager.getKeyById(encryptMeta.cancel_note.kid) : null;

            const soapNotesEncryptKey = encryptMeta?.soap_notes ? this.keyManager.getKeyById(encryptMeta.soap_notes.kid) : null;

            meeting.user_profile.dataValues.photo = this.helper.generatePublicAssetUrl(meeting.user_profile.photo);

            meeting.schedule.user_profile.dataValues.photo = this.helper.generatePublicAssetUrl(meeting.schedule.user_profile.photo);

            meeting.dataValues.soap_notes = soapNotesEncryptKey
                ? this.keyManager.decrypt(soapNotesEncryptKey.key, meeting.soap_notes, encryptMeta.soap_notes.iv, encryptMeta.soap_notes.tag)
                : meeting.soap_notes;

            try {
                meeting.dataValues.soap_notes = JSON.parse(meeting.dataValues.soap_notes);
            } catch (e) {
                /** empty */
            }

            meeting.dataValues.cancel_note = cancelNoteEncryptKey
                ? this.keyManager.decrypt(cancelNoteEncryptKey.key, meeting.cancel_note, encryptMeta.cancel_note.iv, encryptMeta.cancel_note.tag)
                : meeting.cancel_note;

            delete meeting.dataValues.encrypt_meta;

            return meeting;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meeting', error);
        }
    }

    /**
     * Remove meeting
     *
     * @param {number} id Meeting id
     * @returns {boolean}
     * @throws {InternalServerError} If failed to remove meeting
     */
    async removeMeeting(id) {
        try {
            return await this.database.models.Meetings.destroy({ where: { id: id } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to remove meeting', error);
        }
    }

    /**
     * Update meeting
     *
     * @param {object} data
     * @param {number} data.id Meeting id
     * @param {string=} data.stripePriceId Stripe price id
     * @param {string=} data.startsAt Meeting start date
     * @returns {Promise<Meetings>} Schedules model instance
     * @throws {InternalServerError} If failed to update meeting
     */
    async updateMeeting(data) {
        try {
            const meeting = await this.database.models.Meetings.scope(['withSchedule']).findOne({ where: { id: data.id } });

            meeting.stripe_price_id = data.stripePriceId ?? meeting.stripe_price_id;

            if (!dateFns.isEqual(new Date(meeting.starts_at), new Date(data.startsAt))) {
                meeting.ends_at = dateFns.addMinutes(data.startsAt, meeting.schedule.duration);
            }
            meeting.starts_at = data.startsAt ?? meeting.starts_at;

            await meeting.save();

            await meeting.reload();

            delete meeting.dataValues.deleted_at;

            return meeting;
        } catch (error) {
            this.logger.error('Failed to update meeting.', error);

            throw new exceptions.InternalServerError('Failed to update meeting', error);
        }
    }

    /**
     * Cancel meeting
     *
     * @param {number} id Meeting id
     * @returns {Promise<Meeting>}
     * @throws {InternalServerError} If failed to cancel meeting
     */
    async cancelMeeting(id) {
        try {
            const meeting = await this.database.models.Meetings.findOne({ where: { id: id } });

            meeting.canceled_at = new Date();

            meeting.status_id = CANCELED_STATUS_ID;

            await meeting.save();

            return meeting;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to cancel meeting', error);
        }
    }

    /**
     * Draft meeting
     *
     * @param {object} data
     * @param {number} data.id Meeting id
     * @param {object} data.soapNotes Meeting SOAP notes
     * @returns {Promise<Meeting>}
     * @throws {InternalServerError} If failed to complete meeting
     */
    async draftMeeting(data) {
        try {
            const meeting = await this.database.models.Meetings.findOne({ where: { id: data.id } });

            const activeKey = this.keyManager.getActiveKey();

            const encryptMeta = { ...(meeting.encrypt_meta ?? {}) };

            meeting.status_id = INCOMPLETE_STATUS_ID;

            const encryptedSoapNotes = this.keyManager.encrypt(activeKey.key, JSON.stringify(data.soapNotes));
            encryptMeta.soap_notes = {
                iv: encryptedSoapNotes.iv,
                tag: encryptedSoapNotes.tag,
                kid: activeKey.keyId,
            };
            meeting.soap_notes = encryptedSoapNotes.ciphertext;

            this._transcribeAudio(meeting);

            // const audioFileEncryptKey = encryptMeta?.audio_file ? this.keyManager.getKeyById(encryptMeta.audio_file.kid) : null;
            // if (audioFileEncryptKey) {
            //     let audio = await this.awsStorage.readToString(`${MEETING_AUDIO_PATH}/${meeting.slug}.wav`);
            //     audio = this.keyManager.decrypt(audioFileEncryptKey.key, audio, encryptMeta.audio_file.iv, encryptMeta.audio_file.tag);
            //     fs.writeFileSync(`./${Date.now()}.wav`, Buffer.from(audio, 'hex'));
            // }

            meeting.encrypt_meta = encryptMeta;

            await meeting.save();

            meeting.dataValues.soap_notes = data.soapNotes;

            delete meeting.dataValues.encrypt_meta;

            delete meeting.dataValues.deleted_at;

            return meeting;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to draft meeting', error);
        }
    }

    /**
     * Complete meeting
     *
     * @param {object} data
     * @param {number} data.id Meeting id
     * @param {object} data.soapNotes Meeting SOAP notes
     * @returns {Promise<Meeting>}
     * @throws {InternalServerError} If failed to complete meeting
     */
    async completeMeeting(data) {
        try {
            const meeting = await this.database.models.Meetings.findOne({ where: { id: data.id } });

            const activeKey = this.keyManager.getActiveKey();

            const encryptMeta = { ...(meeting.encrypt_meta ?? {}) };

            meeting.completed_at = new Date();

            meeting.status_id = COMPLETE_STATUS_ID;

            const encryptedSoapNotes = this.keyManager.encrypt(activeKey.key, JSON.stringify(data.soapNotes));
            encryptMeta.soap_notes = {
                iv: encryptedSoapNotes.iv,
                tag: encryptedSoapNotes.tag,
                kid: activeKey.keyId,
            };
            meeting.soap_notes = encryptedSoapNotes.ciphertext;

            meeting.encrypt_meta = encryptMeta;

            await meeting.save();

            meeting.dataValues.soap_notes = data.soapNotes;

            delete meeting.dataValues.encrypt_meta;

            delete meeting.dataValues.deleted_at;

            return meeting;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to complete meeting', error);
        }
    }

    /**
     * Check if meeting exist using id or slug
     *
     * @param {number} id Meeting id/slug
     * @returns {boolean}
     * @throws {InternalServerError} If failed to check meeting by id or slug
     */
    async isMeetingExistByIdOrSlug(id) {
        try {
            return Boolean(
                await this.database.models.Meetings.count({
                    where: {
                        [Sequelize.Op.or]: {
                            id: id,
                            slug: id,
                        },
                    },
                }),
            );
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to check meeting', error);
        }
    }

    /**
     * Get ice servers for RTCPeerConnection
     *
     * @returns
     */
    async getIceServers() {
        try {
            const response = await this.twilio.tokens.create();

            return response.iceServers;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get ice servers', error);
        }
    }

    /**
     * Save and append audio buffer to existing meeting audio
     *
     * @param {number} id Meeting id
     * @param {Buffer} buffer Audio buffer
     * @returns {Buffer} Meeting audio buffer
     * @throws {InternalServerError} Failed to save meeting audio
     */
    async saveMeetingAudio(id, buffer, speaker = 'mixed') {
        try {
            const meeting = await this.database.models.Meetings.findOne({ where: { id: id } });

            const activeKey = this.keyManager.getActiveKey();

            // const encryptMeta = { ...(meeting.encrypt_meta ?? {}) };

            // let existingRawAudio = Buffer.alloc(0);

            const fileName = `${Date.now()}.wav`;

            // const audioFileEncryptKey = encryptMeta?.audio_file ? this.keyManager.getKeyById(encryptMeta.audio_file.kid) : null;

            // if (audioFileEncryptKey) {
            //     existingRawAudio = await this.awsStorage.readToString(`${MEETING_AUDIO_PATH}/${meeting.slug}/${fileName}`);
            //     existingRawAudio = this.keyManager.decrypt(
            //         audioFileEncryptKey.key,
            //         existingRawAudio,
            //         encryptMeta.audio_file.iv,
            //         encryptMeta.audio_file.tag,
            //     );
            //     existingRawAudio = Buffer.from(existingRawAudio, 'hex');
            //     existingRawAudio = existingRawAudio.subarray(44);
            // }

            // const newRawAudio = Buffer.concat([existingRawAudio, buffer]);
            const wavHeader = this.helper.generateWavHeader(buffer.length);
            const wavBuffer = Buffer.concat([wavHeader, buffer]);
            const encryptedWavBuffer = this.keyManager.encrypt(activeKey.key, wavBuffer.toString('hex'));
            const wavContent = {
                buffer: encryptedWavBuffer.ciphertext,
            };

            // const encryptedRawAudio = this.keyManager.encrypt(activeKey.key, existingRawAudio.toString('hex'));

            wavContent.encryptMeta = {
                kid: activeKey.keyId,
                iv: encryptedWavBuffer.iv,
                tag: encryptedWavBuffer.tag,
            };

            // meeting.encrypt_meta = encryptMeta;

            // await meeting.save();

            await this.awsStorage.write(`${MEETING_AUDIO_PATH}/${meeting.slug}/${speaker}/${fileName}`, JSON.stringify(wavContent), {
                contentType: 'audio/wav',
                visibility: Visibility.PRIVATE,
            });

            return wavBuffer;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to save meeting audio', error);
        }
    }
}
