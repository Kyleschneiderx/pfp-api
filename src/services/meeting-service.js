import { Sequelize } from 'sequelize';
import { v7 as uuid, validate as validateUuid } from 'uuid';
import { Visibility } from '@flystorage/file-storage';
import * as dateFns from 'date-fns';
import * as exceptions from '../exceptions/index.js';
import {
    CANCELED_STATUS_ID,
    COMPLETE_STATUS_ID,
    INCOMPLETE_STATUS_ID,
    INVITE_CREDIT_TYPE,
    MEETING_AUDIO_PATH,
    UPCOMING_STATUS_ID,
} from '../constants/index.js';

export default class MeetingService {
    constructor({ logger, database, helper, keyManager, twilio, awsStorage, openai, stripe, openAiChat, queryBuilder }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.keyManager = keyManager;
        this.twilio = twilio;
        this.awsStorage = awsStorage;
        this.openai = openai;
        this.stripe = stripe;
        this.openAiChat = openAiChat;
        this.queryBuilder = queryBuilder;
    }

    async _transcribeProviderAudio(files, transcription) {
        // eslint-disable-next-line no-restricted-syntax
        for (const file of files) {
            // eslint-disable-next-line no-await-in-loop
            let audio = await this.awsStorage.readToString(file.path);
            try {
                audio = JSON.parse(audio);
            } catch (e) {
                /** empty */
            }
            const audioFileEncryptKey = audio?.encryptMeta ? this.keyManager.getKeyById(audio.encryptMeta.kid) : null;
            const decryptedAudio = this.keyManager.decrypt(audioFileEncryptKey.key, audio.buffer, audio?.encryptMeta.iv, audio?.encryptMeta.tag);

            const virtualFile = new File([Buffer.from(decryptedAudio, 'hex')], 'audio.wav', { type: 'audio/wav' });
            // eslint-disable-next-line no-await-in-loop
            const transcribed = await this.openai.audio.transcriptions.create({
                file: virtualFile,
                model: process.env.OPENAI_TRANSCRIPTION_MODEL,
                response_format: 'verbose_json',
                timestamp_granularities: ['segment'],
                prompt: 'The following speech is a therapist talking to his/her patient for visitation for Pelvic Floor via Telehealth.',
            });

            transcription.provider_segments = [
                ...(transcription.provider_segments ? transcription.provider_segments : []),
                ...transcribed.segments.map((seg) => ({
                    speaker: 'provider',
                    start: seg.start + (transcription.provider_duration ?? 0),
                    end: seg.end + (transcription.provider_duration ?? 0),
                    text: seg.text.trim(),
                })),
            ];
            transcription.provider_duration = (transcription?.provider_duration ?? 0) + transcribed.duration;
        }
    }

    async _transcribePatientAudio(files, transcription) {
        // eslint-disable-next-line no-restricted-syntax
        for (const file of files) {
            // eslint-disable-next-line no-await-in-loop
            let audio = await this.awsStorage.readToString(file.path);
            try {
                audio = JSON.parse(audio);
            } catch (e) {
                /** empty */
            }
            const audioFileEncryptKey = audio?.encryptMeta ? this.keyManager.getKeyById(audio.encryptMeta.kid) : null;
            const decryptedAudio = this.keyManager.decrypt(audioFileEncryptKey.key, audio.buffer, audio?.encryptMeta.iv, audio?.encryptMeta.tag);

            const virtualFile = new File([Buffer.from(decryptedAudio, 'hex')], 'audio.wav', { type: 'audio/wav' });

            // eslint-disable-next-line no-await-in-loop
            const transcribed = await this.openai.audio.transcriptions.create({
                file: virtualFile,
                model: process.env.OPENAI_TRANSCRIPTION_MODEL,
                response_format: 'verbose_json',
                timestamp_granularities: ['segment'],
                prompt: 'The following speech is a patient visit on the therapist for Pelvic Floor via Telehealth.',
            });

            transcription.patient_segments = [
                ...(transcription.patient_segments ? transcription.patient_segments : []),
                ...transcribed.segments.map((seg) => ({
                    speaker: 'patient',
                    start: seg.start + (transcription.patient_duration ?? 0),
                    end: seg.end + (transcription.patient_duration ?? 0),
                    text: seg.text.trim(),
                })),
            ];
            transcription.patient_duration = (transcription?.patient_duration ?? 0) + transcribed.duration;
        }
    }

    async _transcribeAudio(meeting) {
        try {
            if (!(await this.awsStorage.directoryExists(`${MEETING_AUDIO_PATH}/${meeting.slug}`))) {
                return;
            }

            const activeKey = this.keyManager.getActiveKey();

            const transcription = {};

            const [providerAudioFiles, patientAudioFiles] = await Promise.all([
                this.awsStorage.list(`${MEETING_AUDIO_PATH}/${meeting.slug}/provider`).toArray(),
                this.awsStorage.list(`${MEETING_AUDIO_PATH}/${meeting.slug}/patient`).toArray(),
            ]);

            await Promise.all([
                this._transcribeProviderAudio(providerAudioFiles, transcription),
                this._transcribePatientAudio(patientAudioFiles, transcription),
            ]);

            transcription.total_duration =
                transcription.provider_duration > transcription.patient_duration ? transcription.provider_duration : transcription.patient_duration;

            transcription.provider_segments = transcription.provider_segments.sort((a, b) => a.start - b.start);

            transcription.patient_segments = transcription.patient_segments.sort((a, b) => a.start - b.start);

            const encryptedTranscription = this.keyManager.encrypt(activeKey.key, JSON.stringify(transcription));

            meeting.encrypt_meta = {
                ...meeting.encrypt_meta,
                transcription: {
                    kid: activeKey.keyId,
                    iv: encryptedTranscription.iv,
                    tag: encryptedTranscription.tag,
                },
            };

            meeting.transcription = encryptedTranscription.ciphertext;

            await meeting.save();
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
            const [schedule, user, discoveryCall, visitDiscount, stripeSettings] = await Promise.all([
                this.database.models.Schedules.findOne({
                    attributes: { exclude: ['deleted_at'] },
                    where: { id: data.scheduleId },
                }),
                this.database.models.Users.scope(['withProfile']).findOne({ where: { id: data.userId } }),
                this.database.models.UserInviteCredits.findOne({
                    where: { user_id: data.userId, type: INVITE_CREDIT_TYPE.DISCOVERY_CALL, claimed_at: null },
                }),
                this.database.models.UserInviteCredits.findOne({
                    where: { user_id: data.userId, type: INVITE_CREDIT_TYPE.DISCOUNT, claimed_at: null },
                    order: [['id', 'ASC']],
                }),
                this.database.models.StripeSettings.findAll(),
            ]);

            if (!user.stripe_id) {
                const customer = await this.stripe.customers.create({
                    email: user.email,
                    name: user.user_profile.name,
                });

                user.stripe_id = customer.id;
                await user.save();
            }

            const price = await this.stripe.prices.retrieve(data.stripePriceId);

            const duration = Number(price.metadata.duration ?? 0);

            const hasConflictSlot = await this.database.models.Meetings.count({
                where: {
                    status_id: {
                        [Sequelize.Op.ne]: CANCELED_STATUS_ID,
                    },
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

            if (price.lookup_key === 'free_discovery_call' && !discoveryCall) {
                throw new exceptions.Conflict('You dont have enough discovery call.');
            }

            const settings = this.helper.arrayToObject(stripeSettings, 'key', 'value');

            const meeting = await this.database.models.Meetings.create({
                user_id: data.userId,
                schedule_id: schedule.id,
                slug: uuid(),
                duration: duration,
                timezone: schedule.timezone,
                status_id: UPCOMING_STATUS_ID,
                stripe_price_id: data.stripePriceId,
                stripe_coupon_id: !discoveryCall && visitDiscount ? settings.discount_coupon_id : null,
                benefit_id: discoveryCall?.id ?? visitDiscount?.id,
                starts_at: data.startsAt,
                ends_at: dateFns.addMinutes(data.startsAt, duration),
            });

            if (discoveryCall) {
                discoveryCall.claimer_id = data.userId;
                discoveryCall.claimed_at = new Date().toISOString();
                await discoveryCall.save();
            }

            if (!discoveryCall && visitDiscount) {
                visitDiscount.claimer_id = data.userId;
                visitDiscount.claimed_at = new Date().toISOString();
                await visitDiscount.save();
            }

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

    _resolveMeetingListQuery(filter) {
        return {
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
        };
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
                exclude: ['deleted_at', 'transcription'],
            },
            order: [['id', 'DESC']],
            where: this._resolveMeetingListQuery(filter),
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

            if (row.user_profile) {
                row.user_profile.photo = this.helper.generatePublicAssetUrl(row.user_profile.photo);
            }

            if (row.schedule?.user_profile) {
                row.schedule.user_profile.photo = this.helper.generatePublicAssetUrl(row.schedule.user_profile.photo);
            }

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
                    ...(validateUuid(id) ? { slug: id } : { id: id }),
                },
            });

            meeting.user_profile.photo = this.helper.generatePublicAssetUrl(meeting.user_profile.photo);

            meeting.schedule.user_profile.photo = this.helper.generatePublicAssetUrl(meeting.schedule.user_profile.photo);

            const encryptMeta = meeting.encrypt_meta;

            const cancelNoteEncryptKey = encryptMeta?.cancel_note ? this.keyManager.getKeyById(encryptMeta.cancel_note.kid) : null;

            const soapNotesEncryptKey = encryptMeta?.soap_notes ? this.keyManager.getKeyById(encryptMeta.soap_notes.kid) : null;

            const transcriptionEncryptKey = encryptMeta?.transcription ? this.keyManager.getKeyById(encryptMeta.transcription.kid) : null;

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

            meeting.dataValues.transcription = transcriptionEncryptKey
                ? this.keyManager.decrypt(
                      transcriptionEncryptKey.key,
                      meeting.transcription,
                      encryptMeta.transcription.iv,
                      encryptMeta.transcription.tag,
                  )
                : meeting.transcription;

            try {
                meeting.dataValues.transcription = JSON.parse(meeting.dataValues.transcription);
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
            const meeting = await this.database.models.Meetings.scope(['withBenefit']).findOne({ where: { id: id } });

            meeting.canceled_at = new Date();

            meeting.status_id = CANCELED_STATUS_ID;

            if (meeting.benefit) {
                meeting.benefit.claimer_id = null;

                meeting.benefit.claimed_at = null;

                await meeting.benefit.save();
            }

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
     * @throws {InternalServerError} If failed to draft meeting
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
            const meeting = await this.database.models.Meetings.scope(['withBenefit']).findOne({ where: { id: data.id } });

            const [user, price] = await Promise.all([
                this.database.models.Users.findOne({ where: { id: meeting.user_id } }),
                this.stripe.prices.retrieve(meeting.stripe_price_id),
            ]);

            let coupon = null;
            if (meeting?.stripe_coupon_id) {
                coupon = await this.stripe.coupons.retrieve(meeting?.stripe_coupon_id);
            }

            const activeKey = this.keyManager.getActiveKey();

            const encryptMeta = { ...(meeting.encrypt_meta ?? {}) };

            meeting.completed_at = new Date();

            meeting.status_id = COMPLETE_STATUS_ID;

            if (!data.soapNotes.subjective || !data.soapNotes.objective || !data.soapNotes.assessment || !data.soapNotes.progress) {
                throw new exceptions.UnprocessableEntity('You have to complete the SOAP notes to complete the meeting');
            }

            const encryptedSoapNotes = this.keyManager.encrypt(activeKey.key, JSON.stringify(data.soapNotes));
            encryptMeta.soap_notes = {
                iv: encryptedSoapNotes.iv,
                tag: encryptedSoapNotes.tag,
                kid: activeKey.keyId,
            };
            meeting.soap_notes = encryptedSoapNotes.ciphertext;

            meeting.encrypt_meta = encryptMeta;

            if (meeting?.benefit?.type !== INVITE_CREDIT_TYPE.DISCOVERY_CALL) {
                await this.stripe.paymentIntents.create({
                    customer: user.stripe_id,
                    payment_method: user.default_card_id,
                    description: 'Pelvic Floor Pro Telehealth Visit Payment',
                    confirm: true,
                    off_session: true,
                    amount: coupon ? price.unit_amount * (coupon.percent_off / 100) : price.unit_amount,
                    currency: price.currency,
                });
            }

            await meeting.save();

            meeting.dataValues.soap_notes = data.soapNotes;

            delete meeting.dataValues.encrypt_meta;

            delete meeting.dataValues.deleted_at;

            return meeting;
        } catch (error) {
            if (error instanceof exceptions.UnprocessableEntity) throw error;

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
                        ...(validateUuid(id) ? { slug: id } : { id: id }),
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

            const fileName = `${Date.now()}.wav`;

            const wavHeader = this.helper.generateWavHeader(buffer.length);
            const wavBuffer = Buffer.concat([wavHeader, buffer]);
            const encryptedWavBuffer = this.keyManager.encrypt(activeKey.key, wavBuffer.toString('hex'));
            const wavContent = {
                buffer: encryptedWavBuffer.ciphertext,
            };

            wavContent.encryptMeta = {
                kid: activeKey.keyId,
                iv: encryptedWavBuffer.iv,
                tag: encryptedWavBuffer.tag,
            };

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

    /**
     * Transcribe meeting audio
     *
     * @param {number} meetingId Meeting id
     * @throws {UnprocessableEntity} If meeting captured audio not found
     * @throws {InternalServerError} If failed to transcribe
     */
    async generateTranscription(meetingId) {
        let meeting;
        try {
            meeting = await this.database.models.Meetings.findOne({ where: { id: meetingId } });
        } catch (error) {
            this.logger.error(error.message, error);

            throw error;
        }

        this._transcribeAudio(meeting).catch((error) => this.logger.error(error.message, error));
    }

    /**
     * Transcribe meeting audio
     *
     * @param {number} meetingId Meeting id
     * @throws {UnprocessableEntity} If meeting captured audio not found
     * @throws {InternalServerError} If failed to transcribe
     */
    async generateSoapNotes(meetingId) {
        try {
            const meeting = await this.database.models.Meetings.findOne({ where: { id: meetingId } });

            const encryptMeta = meeting.encrypt_meta;

            const transcriptionEncryptKey = encryptMeta?.transcription ? this.keyManager.getKeyById(encryptMeta.transcription.kid) : null;

            const transcription = transcriptionEncryptKey
                ? this.keyManager.decrypt(
                      transcriptionEncryptKey.key,
                      meeting.transcription,
                      encryptMeta.transcription.iv,
                      encryptMeta.transcription.tag,
                  )
                : meeting.transcription;

            const response = await this.openAiChat(
                [
                    {
                        role: 'system',
                        content: `
                            You are a helpful assistant designed to output JSON. Respond with the requested JSON object and nothing else. Do not include any extra words, markdown formatting, or explanations.
                            The JSON object should have the following properties: subjective, objective, assessment, and progress.
                            The subjective property should be a string.
                            The objective property should be a string.
                            The assessment property should be a string.
                            The progress property should be a string.
                        `,
                    },
                    {
                        role: 'user',
                        content: JSON.stringify(transcription),
                    },
                    {
                        role: 'user',
                        content: `
                            I want you to act as a medical professional. I will provide you with a conversation between the provider and patient on a telehealth visit.
                            I want you to generate a SOAP notes using these conversation between the provider and patient on a telehealth visit.
                            You can check the patient_segments for patient transcription and provider_segments for provider transcription.
                            I want you to create a note for Subjective, Objective, Assessment and Progress based on the conversation.
                            Make sure to include relevant details
                        `,
                    },
                ],
                {
                    response_format: {
                        json_schema: {
                            schema: {
                                type: 'object',
                                properties: {
                                    subjective: { type: 'string' },
                                    objective: { type: 'string' },
                                    assessment: { type: 'string' },
                                    progress: { type: 'string' },
                                },
                                required: ['subjective', 'objective', 'assessment', 'progress'],
                            },
                        },
                    },
                },
            );

            const jsonResponse = response.choices[0]?.message?.content?.replace(/```json\n|```/g, '').trim();

            let parsedJson;
            try {
                parsedJson = JSON.parse(jsonResponse);
            } catch (e) {
                /** empty */
            }

            return parsedJson;
        } catch (error) {
            this.logger.error(error.message, error);

            throw error;
        }
    }

    async getDailyMeetingReminder() {
        try {
            const dateNow = new Date();
            const dayBefore = dateFns.addDays(dateNow, 1);
            const list = await this.database.models.Meetings.findAll({
                order: [['id', 'ASC']],
                where: {
                    status_id: UPCOMING_STATUS_ID,
                    starts_at: dayBefore.toISOString(),
                },
            });

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meetings for reminder', error);
        }
    }

    async getIncomingMeetingReminder() {
        try {
            const dateNow = new Date();
            const tenMinutesBefore = dateFns.addMinutes(dateNow, 10);
            const list = await this.database.models.Meetings.findAll({
                order: [['id', 'ASC']],
                where: {
                    status_id: UPCOMING_STATUS_ID,
                    starts_at: tenMinutesBefore.toISOString(),
                },
            });

            return list;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meetings for reminder', error);
        }
    }

    async cleanupExpiredMeeting() {
        try {
            const dateNow = new Date().toISOString();

            await Promise.all([
                this.database.models.Meetings.update(
                    { status_id: INCOMPLETE_STATUS_ID },
                    {
                        where: {
                            status_id: UPCOMING_STATUS_ID,
                            has_patient_entered: true,
                            ends_at: {
                                [Sequelize.Op.lte]: dateNow,
                            },
                        },
                    },
                ),
                this.database.models.Meetings.update(
                    { status_id: CANCELED_STATUS_ID, cancel_note: 'Visit expired', canceled_at: new Date().toISOString() },
                    {
                        where: {
                            status_id: UPCOMING_STATUS_ID,
                            has_patient_entered: false,
                            ends_at: {
                                [Sequelize.Op.lte]: dateNow,
                            },
                        },
                    },
                ),
            ]);
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to clean up expired meeting', error);
        }
    }
}
