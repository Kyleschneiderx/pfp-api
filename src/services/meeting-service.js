import { Sequelize } from 'sequelize';
import { v7 as uuid, validate as validateUuid } from 'uuid';
import { Visibility } from '@flystorage/file-storage';
import * as dateFns from 'date-fns';
import {
    CreateMeetingCommand,
    CreateAttendeeCommand,
    GetMeetingCommand,
    ListAttendeesCommand,
    StartMeetingTranscriptionCommand,
    NotFoundException as ChimeMeetingNotFoundException,
} from '@aws-sdk/client-chime-sdk-meetings';
import {
    CreateMediaCapturePipelineCommand,
    DeleteMediaCapturePipelineCommand,
    NotFoundException as ChimeMediaPipelineNotFoundException,
} from '@aws-sdk/client-chime-sdk-media-pipelines';
import { InvokeCommand } from '@aws-sdk/client-lambda';
import * as exceptions from '../exceptions/index.js';
import {
    CANCELED_STATUS_ID,
    COMPLETE_STATUS_ID,
    INCOMPLETE_STATUS_ID,
    MEETING_AUDIO_PATH,
    PLATFORM_FEE_PERCENT,
    UPCOMING_STATUS_ID,
} from '../constants/index.js';

export default class MeetingService {
    constructor({
        logger,
        database,
        helper,
        keyManager,
        twilio,
        chime,
        chimePipelines,
        awsLambda,
        awsStorage,
        openai,
        stripe,
        openAiChat,
        queryBuilder,
    }) {
        this.database = database;
        this.logger = logger;
        this.helper = helper;
        this.keyManager = keyManager;
        this.twilio = twilio;
        this.chime = chime;
        this.chimePipelines = chimePipelines;
        this.awsLambda = awsLambda;
        this.awsStorage = awsStorage;
        this.openai = openai;
        this.stripe = stripe;
        this.openAiChat = openAiChat;
        this.queryBuilder = queryBuilder;
    }

    /**
     * @deprecated Use saveChimeTranscription() instead. Amazon Transcribe via Chime SDK Live
     * Transcription replaces the per-speaker Whisper audio pipeline.
     */
    async _transcribeProviderAudio(files, transcription) {
        for (const file of files) {
            let audio = await this.awsStorage.readToString(file.path);
            try {
                audio = JSON.parse(audio);
            } catch (e) {
                /** empty */
            }
            const audioFileEncryptKey = audio?.encryptMeta ? this.keyManager.getKeyById(audio.encryptMeta.kid) : null;
            const decryptedAudio = this.keyManager.decrypt(audioFileEncryptKey.key, audio.buffer, audio?.encryptMeta.iv, audio?.encryptMeta.tag);

            const virtualFile = new File([Buffer.from(decryptedAudio, 'hex')], 'audio.wav', { type: 'audio/wav' });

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

    /**
     * @deprecated Use saveChimeTranscription() instead. Amazon Transcribe via Chime SDK Live
     * Transcription replaces the per-speaker Whisper audio pipeline.
     */
    async _transcribePatientAudio(files, transcription) {
        for (const file of files) {
            let audio = await this.awsStorage.readToString(file.path);
            try {
                audio = JSON.parse(audio);
            } catch (e) {
                /** empty */
            }
            const audioFileEncryptKey = audio?.encryptMeta ? this.keyManager.getKeyById(audio.encryptMeta.kid) : null;
            const decryptedAudio = this.keyManager.decrypt(audioFileEncryptKey.key, audio.buffer, audio?.encryptMeta.iv, audio?.encryptMeta.tag);

            const virtualFile = new File([Buffer.from(decryptedAudio, 'hex')], 'audio.wav', { type: 'audio/wav' });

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

    /**
     * @deprecated Use saveChimeTranscription() instead. Amazon Transcribe via Chime SDK Live
     * Transcription replaces the per-speaker Whisper audio pipeline.
     */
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
     * @param {string} data.user_id User id
     * @param {string} data.schedule_id Schedule id
     * @param {string} data.stripe_price_id Stripe price id
     * @param {string} data.voucher_id Voucher id
     * @param {string} data.starts_at Meeting start date
     * @returns {Promise<Meetings>} Meetings model instance
     * @throws {InternalServerError} If failed to create meeting
     */
    async create(data) {
        const t = await this.database.transaction();
        try {
            const [schedule, user] = await Promise.all([
                this.database.models.Schedules.findOne({
                    attributes: { exclude: ['deleted_at'] },
                    where: { id: data.schedule_id },
                    include: [{ association: 'user' }],
                }),
                this.database.models.Users.findOne({
                    where: { id: data.user_id },
                    include: [{ association: 'user_profile' }],
                }),
            ]);

            if (!schedule.user?.stripe_account_id || !schedule.user?.stripe_payouts_enabled) {
                throw new exceptions.UnprocessableEntity('This provider is not yet able to accept paid visits.');
            }

            let visitDiscount = null;
            if (data.voucher_id) {
                visitDiscount = await this.database.models.UserPromoCodes.findOne({
                    where: { user_id: data.user_id, id: data.voucher_id, claimed_at: null },
                    order: [['id', 'ASC']],
                });
            }

            if (!user.stripe_id) {
                const customer = await this.stripe.customers.create({
                    email: user.email,
                    name: user.user_profile.name,
                });

                user.stripe_id = customer.id;
                await user.save({ transaction: t });
            }

            const price = await this.stripe.prices.retrieve(data.stripe_price_id);

            const duration = Number(price.metadata.duration ?? 0);

            const hasConflictSlot = await this.database.models.Meetings.count({
                where: {
                    schedule_id: schedule.id,
                    status_id: {
                        [Sequelize.Op.ne]: CANCELED_STATUS_ID,
                    },
                    [Sequelize.Op.or]: {
                        starts_at: {
                            [Sequelize.Op.gte]: data.starts_at,
                            [Sequelize.Op.lte]: dateFns.addMinutes(data.starts_at, duration),
                        },
                        ends_at: {
                            [Sequelize.Op.gt]: data.starts_at,
                            [Sequelize.Op.lt]: dateFns.addMinutes(data.starts_at, duration),
                        },
                    },
                },
            });
            if (hasConflictSlot) {
                throw new exceptions.Conflict('Time slot already booked. Try to look for another available slot.');
            }

            const meeting = await this.database.models.Meetings.create(
                {
                    user_id: data.user_id,
                    provider_id: schedule.user_id,
                    schedule_id: schedule.id,
                    slug: uuid(),
                    duration: duration,
                    timezone: schedule.timezone,
                    status_id: UPCOMING_STATUS_ID,
                    stripe_price_id: data.stripe_price_id,
                    benefit_id: visitDiscount?.id,
                    starts_at: data.starts_at,
                    ends_at: dateFns.addMinutes(data.starts_at, duration),
                    in_person_visit: data.in_person_visit ?? false,
                    ...(data.in_person_visit && data.address_id && { address_id: data.address_id }),
                },
                { transaction: t },
            );

            if (visitDiscount) {
                visitDiscount.claimed_at = new Date().toISOString();
                await visitDiscount.save({ transaction: t });
            }

            await t.commit();

            meeting.schedule = schedule;

            return meeting;
        } catch (error) {
            await t.rollback();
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
     * @param {string=} filter.user_id Meeting user id
     * @param {string=} filter.search Meeting searchable (schedule name, user name, user email, etc...)
     * @param {number=} filter.schedule_id Schedule id
     * @param {number=} filter.status_id Status id
     * @param {string=} filter.slug Meeting slug
     * @param {string=} filter.name Meeting name
     * @param {string=} filter.starts_at Meeting start date
     * @param {string=} filter.ends_at Meeting end date
     * @param {string=} filter.meeting_date Meeting date
     * @param {Array=} filter.sort Field and order to be use for sorting
     * @example [ [ {field}:{order} ] ]
     * @param {number=} filter.page Page for list to navigate
     * @param {number=} filter.page_items Number of items return per page
     * @returns {Promise<{
     * data: Schedules[],
     * page: number,
     * page_items: number,
     * max_page: number
     * }>} Schedules instance and pagination details
     * @throws {InternalServerError} If failed to get schedule list
     * @throws {NotFoundError} If no records found
     */
    async list(filter) {
        const builder = this.queryBuilder.init(filter);

        try {
            const list = builder.paginateResult(
                await this.database.models.Meetings.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    attributes: {
                        exclude: ['transcription'],
                    },
                    where: {
                        ...builder.allowedFilter('user_id'),
                        ...builder.allowedFilter('schedule_id'),
                        ...builder.allowedFilter('status_id'),
                        ...builder.allowedFilter('slug'),
                        ...builder.allowedSearch(['schedule.name', 'user.user_profile.name', 'user.email']),
                        ...builder.allowedFilter({ field: 'name', op: 'substring' }),
                        ...(filter.starts_at && { starts_at: { [Sequelize.Op.gte]: filter.starts_at } }),
                        ...(filter.starts_at && filter.ends_at && { ends_at: { [Sequelize.Op.lte]: filter.ends_at } }),
                        ...builder.allowedFilter({
                            field: 'meeting_date',
                            column: 'starts_at',
                            op: 'and',
                            callback: (value) => [{ [Sequelize.Op.gte]: `${value}T00:00:00.000Z` }, { [Sequelize.Op.lte]: `${value}T23:59:59.000Z` }],
                        }),
                    },
                    ...builder.allowedInclude([
                        ['schedule', () => ({ include: [{ association: 'user_profile' }] })],
                        ['user_profile', () => ({ required: true })],
                        'status',
                        'address',
                    ]),
                    ...builder.allowedSort(['id', 'name', 'starts_at', 'ends_at']),
                    ...builder.allowedPaginate(),
                }),
            );

            if (!list.data.length) throw new exceptions.NotFound('No records found.');

            list.data.forEach((row) => {
                row.decryptData();
            });

            return list;
        } catch (error) {
            if (error instanceof exceptions.NotFound) throw error;

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meetings', error);
        }
    }

    /**
     * Get meeting
     *
     * @param {object} filter
     * @param {string=} filter.id Meeting id
     * @returns {Promise<Meetings>} Meeting instance
     * @throws {InternalServerError} If failed to get meeting
     */
    async get(filter) {
        const builder = this.queryBuilder.init(filter);
        try {
            const meeting = await this.database.models.Meetings.findOne({
                nest: true,
                subQuery: false,
                ...builder.allowedInclude([
                    ['schedule', () => ({ include: [{ association: 'user_profile' }] })],
                    ['user_profile', () => ({ required: true })],
                    'status',
                ]),
                where: {
                    ...(validateUuid(filter.id) ? { slug: filter.id } : { id: filter.id }),
                },
            });

            meeting.decryptData();

            return meeting;
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to get meeting', error);
        }
    }

    /**
     * Update meeting
     *
     * @param {Meetings} meeting Meeting instance
     * @param {object} data
     * @param {number} data.id Meeting id
     * @param {string=} data.stripe_price_id Stripe price id
     * @param {string=} data.starts_at Meeting start date
     * @returns {Promise<Meetings>} Schedules model instance
     * @throws {InternalServerError} If failed to update meeting
     */
    async update(meeting, data) {
        try {
            await meeting.reload({ include: [{ association: 'schedule' }] });

            meeting.stripe_price_id = data.stripe_price_id ?? meeting.stripe_price_id;

            if (!dateFns.isEqual(new Date(meeting.starts_at), new Date(data.starts_at))) {
                meeting.ends_at = dateFns.addMinutes(data.starts_at, meeting.schedule.duration);
            }
            meeting.starts_at = data.starts_at ?? meeting.starts_at;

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
     * @param {Meetings} meeting Meeting instance
     * @returns {Promise<Meeting>}
     * @throws {InternalServerError} If failed to cancel meeting
     */
    async cancelMeeting(meeting) {
        const t = await this.database.transaction();
        try {
            await meeting.reload({ include: [{ association: 'benefit' }] });

            meeting.canceled_at = new Date();

            meeting.status_id = CANCELED_STATUS_ID;

            if (meeting.benefit) {
                meeting.benefit.claimed_at = null;

                await meeting.benefit.save({ transaction: t });
            }

            await meeting.save({ transaction: t });

            await t.commit();

            return meeting;
        } catch (error) {
            await t.rollback();

            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to cancel meeting', error);
        }
    }

    /**
     * Draft meeting
     *
     * @param {Meetings} meeting Meeting instance
     * @param {object} data
     * @param {number} data.id Meeting id
     * @param {object} data.soap_notes Meeting SOAP notes
     * @returns {Promise<Meeting>}
     * @throws {InternalServerError} If failed to draft meeting
     */
    async draftMeeting(meeting, data) {
        try {
            const activeKey = this.keyManager.getActiveKey();

            const encryptMeta = { ...(meeting.encrypt_meta ?? {}) };

            meeting.status_id = INCOMPLETE_STATUS_ID;

            const encryptedSoapNotes = this.keyManager.encrypt(activeKey.key, JSON.stringify(data.soap_notes));
            encryptMeta.soap_notes = {
                iv: encryptedSoapNotes.iv,
                tag: encryptedSoapNotes.tag,
                kid: activeKey.keyId,
            };
            meeting.soap_notes = encryptedSoapNotes.ciphertext;

            meeting.encrypt_meta = encryptMeta;

            await meeting.save();

            meeting.soap_notes = data.soap_notes;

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
     * @param {Meetings} meeting Meeting instance
     * @param {object} data
     * @param {number} data.id Meeting id
     * @param {object} data.soap_notes Meeting SOAP notes
     * @returns {Promise<Meeting>}
     * @throws {InternalServerError} If failed to complete meeting
     */
    async completeMeeting(meeting, data) {
        try {
            await meeting.reload({ include: [{ association: 'benefit' }, { association: 'schedule', include: [{ association: 'user' }] }] });
            if (!meeting.has_patient_entered) {
                throw new exceptions.UnprocessableEntity('Patient must check in before the visit can be completed and charged.');
            }

            const provider = meeting.schedule?.user;

            const [user, price] = await Promise.all([
                this.database.models.Users.findOne({ where: { id: meeting.user_id } }),
                this.stripe.prices.retrieve(meeting.stripe_price_id),
            ]);

            const activeKey = this.keyManager.getActiveKey();

            const encryptMeta = { ...(meeting.encrypt_meta ?? {}) };

            meeting.completed_at = new Date();

            meeting.status_id = COMPLETE_STATUS_ID;

            if (!data.soap_notes.subjective || !data.soap_notes.objective || !data.soap_notes.assessment || !data.soap_notes.progress) {
                throw new exceptions.UnprocessableEntity('You have to complete the SOAP notes to complete the meeting');
            }

            const encryptedSoapNotes = this.keyManager.encrypt(activeKey.key, JSON.stringify(data.soap_notes));
            encryptMeta.soap_notes = {
                iv: encryptedSoapNotes.iv,
                tag: encryptedSoapNotes.tag,
                kid: activeKey.keyId,
            };
            meeting.soap_notes = encryptedSoapNotes.ciphertext;

            meeting.encrypt_meta = encryptMeta;

            const amountToPay = meeting.benefit ? price.unit_amount - price.unit_amount * (meeting.benefit.percent_off / 100) : price.unit_amount;

            meeting.amount = price.unit_amount;
            meeting.amount_paid = amountToPay;
            meeting.amount_refunded = 0;
            meeting.platform_fee_amount = 0;
            if (amountToPay > 0) {
                if (!provider?.stripe_account_id || !provider?.stripe_payouts_enabled) {
                    throw new exceptions.UnprocessableEntity('Provider has not completed payment onboarding and cannot be paid for this visit.');
                }

                const platformFeeAmount = Math.round(amountToPay * (PLATFORM_FEE_PERCENT / 100));

                const paymentIntent = await this.stripe.paymentIntents.create({
                    customer: user.stripe_id,
                    payment_method: user.default_card_id,
                    description: 'Pelvic Floor Pro Telehealth Visit Payment',
                    confirm: true,
                    off_session: true,
                    amount: amountToPay,
                    currency: price.currency,
                    application_fee_amount: platformFeeAmount,
                    transfer_data: {
                        destination: provider.stripe_account_id,
                    },
                    metadata: {
                        meeting_id: String(meeting.id),
                        provider_id: String(provider.id),
                    },
                });
                meeting.transaction_id = paymentIntent.id;
                meeting.platform_fee_amount = platformFeeAmount;
            }

            await meeting.save();

            meeting.soap_notes = data.soap_notes;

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
     * Refund a completed visit's payment.
     *
     * Because the visit was paid via a Stripe Connect destination charge (70% to the
     * provider, 30% platform fee), the refund reverses the transfer to the provider and
     * refunds the platform's application fee proportionally to the refunded amount. The
     * meeting's `amount_paid`/`amount_refunded` columns are reconciled by the
     * `charge.refunded` webhook (single source of truth), not here.
     *
     * @param {Meetings} meeting Meetings model instance
     * @param {object} [options]
     * @param {number} [options.amount] Optional partial refund amount in cents; full refund when omitted
     * @returns {Promise<object>} The Stripe refund object
     * @throws {UnprocessableEntity} If the visit has no charge to refund
     * @throws {InternalServerError} If the refund fails
     */
    async refundVisit(meeting, options = {}) {
        try {
            if (!meeting.transaction_id) {
                throw new exceptions.UnprocessableEntity('This visit has no payment to refund.');
            }

            const refund = await this.stripe.refunds.create({
                payment_intent: meeting.transaction_id,
                reverse_transfer: true,
                refund_application_fee: true,
                ...(options.amount && { amount: options.amount }),
            });

            return refund;
        } catch (error) {
            if (error?.isCustom) throw error;

            this.logger.error('Failed to refund visit.', error);

            throw new exceptions.InternalServerError('Failed to refund visit', error);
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
     * @deprecated Use createChimeSession() instead. AWS Chime SDK manages its own
     * media infrastructure — clients no longer need separate ICE servers.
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
     * @deprecated Client-side audio capture is superseded by Amazon Transcribe via Chime SDK
     * Live Transcription. Use saveChimeTranscription() to persist the resulting text segments.
     * Kept for backward compatibility with clients that have not yet migrated to Chime SDK.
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
     * Save transcription produced by Amazon Transcribe via Chime SDK Live Transcription.
     * The client collects speaker-attributed segments from TranscriptEvent and submits them here.
     * Stored in the same encrypted format used by the Whisper pipeline so downstream SOAP note
     * generation is unchanged.
     *
     * Expected segment shape:
     * @example [{ speaker: 'provider'|'patient', start: number, end: number, text: string }]
     *
     * @param {Meetings} meeting - Meeting model instance
     * @param {{ segments: Array<{ speaker: string, start: number, end: number, text: string }> }} data
     * @returns {Promise<void>}
     * @throws {InternalServerError} If failed to save transcription
     */
    async saveChimeTranscription(meeting, data) {
        try {
            const activeKey = this.keyManager.getActiveKey();

            const providerSegments = data.segments.filter((s) => s.speaker === 'provider').sort((a, b) => a.start - b.start);

            const patientSegments = data.segments.filter((s) => s.speaker === 'patient').sort((a, b) => a.start - b.start);

            const providerDuration = providerSegments.length ? providerSegments[providerSegments.length - 1].end : 0;
            const patientDuration = patientSegments.length ? patientSegments[patientSegments.length - 1].end : 0;

            const transcription = {
                provider_segments: providerSegments,
                patient_segments: patientSegments,
                provider_duration: providerDuration,
                patient_duration: patientDuration,
                total_duration: Math.max(providerDuration, patientDuration),
            };

            const encryptedTranscription = this.keyManager.encrypt(activeKey.key, JSON.stringify(transcription));

            meeting.encrypt_meta = {
                ...(meeting.encrypt_meta ?? {}),
                transcription: {
                    kid: activeKey.keyId,
                    iv: encryptedTranscription.iv,
                    tag: encryptedTranscription.tag,
                },
            };

            meeting.transcription = encryptedTranscription.ciphertext;
            meeting.transcription_pending = false;

            await meeting.save();
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to save Chime transcription', error);
        }
    }

    /**
     * Poll S3 for completed Amazon Transcribe jobs and persist the results.
     * Called by the scheduler task. Processes meetings with transcription_pending
     * that still have no transcription saved in the database.
     *
     * Lambda names each Transcribe job "meeting-{slug}" and writes the output to
     * meetings/{slug}/transcription/meeting-{slug}.json. This method checks that
     * key for each eligible meeting.
     *
     * @returns {Promise<void>}
     */
    async pollTranscriptionResults() {
        const meetings = await this.database.models.Meetings.findAll({
            where: {
                transcription_pending: true,
                transcription: null,
            },
            limit: 50,
            order: [['id', 'ASC']],
        });

        for (const meeting of meetings) {
            try {
                const transcriptKey = `${MEETING_AUDIO_PATH}/${meeting.slug}/transcription/meeting-${meeting.slug}.json`;

                const fileExists = await this.awsStorage.fileExists(transcriptKey);

                if (!fileExists) continue;

                const raw = await this.awsStorage.readToString(transcriptKey);
                const transcribeResult = JSON.parse(raw);
                const segments = this._parseTranscribeOutput(transcribeResult);

                await this.saveChimeTranscription(meeting, { segments });
            } catch (error) {
                this.logger.error(`Failed to save transcription for meeting ${meeting.slug}`, error);
            }
        }
    }

    /**
     * Parse Amazon Transcribe JSON output into the speaker-attributed segment format
     * expected by saveChimeTranscription(). Prefers results.audio_segments (dialog-style
     * turns); otherwise merges pronunciation items from results.items. Maps spk_0 → provider,
     * other speaker labels → patient.
     *
     * @param {object} transcribeResult - Parsed Transcribe job JSON (full job or results object)
     * @returns {Array<{ speaker: string, start: number, end: number, text: string }>}
     */
    _parseTranscribeOutput(transcribeResult) {
        const results = transcribeResult.results ?? transcribeResult;
        const audioSegments = results.audio_segments;

        if (Array.isArray(audioSegments) && audioSegments.length > 0) {
            return audioSegments
                .map((seg) => ({
                    speaker: seg.speaker_label === 'spk_0' ? 'provider' : 'patient',
                    start: parseFloat(seg.start_time),
                    end: parseFloat(seg.end_time),
                    text: (seg.transcript ?? '').trim(),
                }))
                .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.text.length > 0);
        }

        const items = results.items ?? [];
        const speakerSegments = results.speaker_labels?.segments ?? [];

        const timeToSpeaker = new Map();
        for (const seg of speakerSegments) {
            for (const item of seg.items ?? []) {
                timeToSpeaker.set(item.start_time, seg.speaker_label);
            }
        }

        const segments = [];
        let currentSegment = null;

        for (const item of items) {
            if (item.type !== 'pronunciation') continue;

            const speakerLabel = item.speaker_label ?? timeToSpeaker.get(item.start_time) ?? 'spk_0';
            const role = speakerLabel === 'spk_0' ? 'provider' : 'patient';
            const word = item.alternatives?.[0]?.content ?? '';
            const start = parseFloat(item.start_time);
            const end = parseFloat(item.end_time);

            if (!currentSegment || currentSegment.speaker !== role) {
                if (currentSegment) segments.push(currentSegment);
                currentSegment = { speaker: role, start, end, text: word };
            } else {
                currentSegment.end = end;
                currentSegment.text += ` ${word}`;
            }
        }

        if (currentSegment) segments.push(currentSegment);

        return segments;
    }

    /**
     * Transcribe meeting audio
     *
     * @deprecated Use saveChimeTranscription() instead. Amazon Transcribe via Chime SDK Live
     * Transcription replaces the Whisper-based audio capture pipeline.
     *
     * @param {Meetings} meeting Meeting instance
     * @throws {UnprocessableEntity} If meeting captured audio not found
     * @throws {InternalServerError} If failed to transcribe
     */
    async generateTranscription(meeting) {
        this._transcribeAudio(meeting).catch((error) => this.logger.error(error.message, error));
    }

    /**
     * Manually trigger post-session transcription via Lambda + Amazon Transcribe.
     * This invokes an async Lambda that concatenates Chime capture fragments into
     * a single MP3, then starts an Amazon Transcribe batch job whose output lands at:
     * `{MEETING_AUDIO_PATH}/{slug}/transcription/meeting-{slug}.json`
     *
     * @param {Meetings} meeting - Meeting model instance
     * @returns {Promise<{ invoked: boolean }>}
     */
    async triggerChimeTranscription(meeting) {
        if (meeting.transcription) return { invoked: false };

        if (meeting.transcription_pending) return { invoked: false };

        const functionName = process.env.CHIME_CONCAT_TRANSCRIBE_LAMBDA_NAME;
        if (!functionName) {
            throw new exceptions.InternalServerError('Missing CHIME_CONCAT_TRANSCRIBE_LAMBDA_NAME');
        }

        if (!process.env.S3_BUCKET_NAME) {
            throw new exceptions.InternalServerError('Missing S3_BUCKET_NAME');
        }

        const transcriptKey = `${MEETING_AUDIO_PATH}/${meeting.slug}/transcription/meeting-${meeting.slug}.json`;
        const transcriptExists = await this.awsStorage.fileExists(transcriptKey);
        if (transcriptExists) return { invoked: false };

        const recordingPrefix = `${MEETING_AUDIO_PATH}/${meeting.slug}/recording/`;
        const hasRecording = await this.awsStorage.directoryExists(recordingPrefix);
        if (!hasRecording) {
            throw new exceptions.UnprocessableEntity('No meeting recording artifacts found.');
        }

        const payload = {
            slug: meeting.slug,
            app_env: process.env.APP_ENV,
            bucket: process.env.S3_BUCKET_NAME,
            meeting_audio_path: MEETING_AUDIO_PATH,
        };

        await this.awsLambda.send(
            new InvokeCommand({
                FunctionName: functionName,
                InvocationType: 'Event',
                Payload: Buffer.from(JSON.stringify(payload)),
            }),
        );

        meeting.transcription_pending = true;
        await meeting.save();

        return { invoked: true };
    }

    /**
     * Transcribe meeting audio
     *
     * @param {Meetings} meeting Meeting instance
     * @throws {UnprocessableEntity} If meeting captured audio not found
     * @throws {InternalServerError} If failed to transcribe
     */
    async generateSoapNotes(meeting) {
        try {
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

    /**
     * Get daily meeting reminder
     *
     * @returns {Promise<Meetings[]>} Daily meeting reminder list
     * @throws {InternalServerError} If failed to get daily meeting reminder
     */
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

    /**
     * Get incoming meeting reminder
     *
     * @returns {Promise<Meetings[]>} Incoming meeting reminder list
     * @throws {InternalServerError} If failed to get incoming meeting reminder
     */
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

    /**
     * Cleanup expired meeting
     *
     * @throws {InternalServerError} If failed to cleanup expired meeting
     */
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

    /**
     * Create or retrieve an AWS Chime SDK meeting and create an attendee for the given user.
     * Returns the Meeting and Attendee objects required by MeetingSessionConfiguration on the frontend.
     *
     * If the stored chime_meeting_id no longer exists on Chime (expired/deleted), a new meeting is
     * created transparently and the stored ID is updated.
     *
     * Also starts a Media Capture Pipeline on first creation to archive mixed meeting audio to S3.
     *
     * @param {Meetings} meeting - Meeting model instance
     * @param {number} userId - Authenticated user id
     * @returns {Promise<{ meeting: object, attendee: object, meetingRecord: Meetings }>} Chime session + persisted meeting row
     * @throws {InternalServerError} If Chime API calls fail
     */
    async createChimeSession(meeting, userId) {
        try {
            const now = new Date();
            const meetingStartsAt = new Date(meeting.starts_at);
            const meetingEndsAt = new Date(meeting.ends_at);

            if (!meeting.has_patient_entered && now >= meetingStartsAt && now <= meetingEndsAt) {
                meeting.has_patient_entered = true;
                await meeting.save();
            }

            const { chimeMeeting } = await this._ensureChimeMeeting(meeting);

            const attendeeResponse = await this.chime.send(
                new CreateAttendeeCommand({
                    MeetingId: chimeMeeting.MeetingId,
                    ExternalUserId: `${process.env.APP_ENV}-${userId}`,
                }),
            );

            return {
                chime_meeting: chimeMeeting,
                attendee: attendeeResponse.Attendee,
                meeting: meeting,
            };
        } catch (error) {
            this.logger.error(error.message, error);

            throw new exceptions.InternalServerError('Failed to create Chime session', error);
        }
    }

    /**
     * @param {Meetings} meeting
     * @returns {Promise<{ chimeMeeting: object, wasCreated: boolean }>}
     */
    async _ensureChimeMeeting(meeting) {
        let chimeMeeting = null;

        if (meeting.chime_meeting_id) {
            try {
                const response = await this.chime.send(new GetMeetingCommand({ MeetingId: meeting.chime_meeting_id }));
                chimeMeeting = response.Meeting;
            } catch (error) {
                if (!(error instanceof ChimeMeetingNotFoundException)) {
                    throw error;
                }
                chimeMeeting = null;
            }
        }

        if (!chimeMeeting) {
            const response = await this.chime.send(
                new CreateMeetingCommand({
                    ClientRequestToken: uuid(),
                    MediaRegion: process.env.CHIME_REGION ?? 'us-west-2',
                    ExternalMeetingId: meeting.slug,
                }),
            );
            chimeMeeting = response.Meeting;

            meeting.chime_meeting_id = chimeMeeting.MeetingId;
            await meeting.save();

            return { chimeMeeting, wasCreated: true };
        }

        return { chimeMeeting, wasCreated: false };
    }

    async startMeetingRecording(meeting) {
        if (meeting.chime_media_pipeline_id) {
            throw new exceptions.BadRequest('Recording already started.');
        }

        const { chimeMeeting } = await this._ensureChimeMeeting(meeting);

        await this._createMediaCapturePipelineAndPersist(meeting, chimeMeeting);

        return meeting;
    }

    async stopMeetingRecording(meeting) {
        if (!meeting.chime_media_pipeline_id) {
            throw new exceptions.BadRequest('No active recording.');
        }

        const pipelineId = meeting.chime_media_pipeline_id;

        try {
            await this.chimePipelines.send(new DeleteMediaCapturePipelineCommand({ MediaPipelineId: pipelineId }));
        } catch (error) {
            if (error instanceof ChimeMediaPipelineNotFoundException) {
                meeting.chime_media_pipeline_id = null;
                meeting.chime_media_pipeline_stop_failed_at = null;
                await meeting.save();

                return meeting;
            }

            this.logger.error('Failed to delete media capture pipeline.', error);
            meeting.chime_media_pipeline_stop_failed_at = new Date();
            await meeting.save();

            return meeting;
        }

        meeting.chime_media_pipeline_id = null;
        meeting.chime_media_pipeline_stop_failed_at = null;
        await meeting.save();

        return meeting;
    }

    async reconcileOrphanChimeMediaPipelines() {
        const meetings = await this.database.models.Meetings.findAll({
            attributes: ['id', 'slug', 'chime_meeting_id', 'chime_media_pipeline_id', 'status_id', 'chime_media_pipeline_stop_failed_at'],
            where: {
                chime_meeting_id: {
                    [Sequelize.Op.ne]: null,
                },
                chime_media_pipeline_id: {
                    [Sequelize.Op.ne]: null,
                },
                chime_media_pipeline_stop_failed_at: null,
                status_id: {
                    [Sequelize.Op.notIn]: [COMPLETE_STATUS_ID, CANCELED_STATUS_ID],
                },
            },
        });

        for (const meeting of meetings) {
            try {
                await this._reconcileOrphanChimeMediaPipelineRow(meeting);
            } catch (error) {
                this.logger.error('reconcile orphan Chime media pipeline failed', {
                    meetingId: meeting.id,
                    err: error,
                });
            }
        }
    }

    async _reconcileOrphanChimeMediaPipelineRow(meeting) {
        const chimeMeetingId = meeting.chime_meeting_id;

        try {
            await this.chime.send(new GetMeetingCommand({ MeetingId: chimeMeetingId }));
        } catch (error) {
            if (error instanceof ChimeMeetingNotFoundException) {
                await this.stopMeetingRecording(meeting);

                return;
            }

            throw error;
        }

        let attendeeCount;

        try {
            attendeeCount = await this._countChimeMeetingAttendees(chimeMeetingId);
        } catch (error) {
            if (error instanceof ChimeMeetingNotFoundException) {
                await this.stopMeetingRecording(meeting);

                return;
            }

            throw error;
        }

        if (attendeeCount === 0) {
            await this.stopMeetingRecording(meeting);
        }
    }

    async _countChimeMeetingAttendees(meetingId) {
        let total = 0;
        let nextToken;

        do {
            const response = await this.chime.send(
                new ListAttendeesCommand({
                    MeetingId: meetingId,
                    NextToken: nextToken,
                }),
            );

            total += response.Attendees?.length ?? 0;
            nextToken = response.NextToken;
        } while (nextToken);

        return total;
    }

    /**
     * Start Amazon Transcribe live transcription on the given Chime meeting.
     *
     * @deprecated Post-session transcription via Lambda + FFmpeg replaces this real-time approach.
     * The Lambda function is triggered after meeting completion via triggerAudioProcessing().
     * Kept for reference; no longer called from createChimeSession().
     *
     * @param {object} chimeMeeting - Chime Meeting object from CreateMeeting response
     */
    async _startMeetingTranscription(chimeMeeting) {
        try {
            await this.chime.send(
                new StartMeetingTranscriptionCommand({
                    MeetingId: chimeMeeting.MeetingId,
                    TranscriptionConfiguration: {
                        EngineTranscribeSettings: {
                            LanguageCode: process.env.AWS_TRANSCRIBE_LANGUAGE_CODE ?? 'en-US',
                            ShowSpeakerLabel: true,
                        },
                    },
                }),
            );
        } catch (error) {
            this.logger.error('Failed to start meeting transcription (non-fatal).', error);
        }
    }

    /**
     * Start a Media Capture Pipeline for the given Chime meeting.
     * Audio chunks are saved to S3 under meetings/{slug}/recording/.
     * The pipeline stops automatically when the Chime meeting ends.
     *
     * @param {Meetings} meeting - Meeting model instance
     * @param {object} chimeMeeting - Chime Meeting object from CreateMeeting response
     */
    async _createMediaCapturePipelineAndPersist(meeting, chimeMeeting) {
        const bucketArn = `arn:aws:s3:::${process.env.S3_BUCKET_NAME}`;

        const response = await this.chimePipelines.send(
            new CreateMediaCapturePipelineCommand({
                SourceType: 'ChimeSdkMeeting',
                SourceArn: chimeMeeting.MeetingArn,
                SinkType: 'S3Bucket',
                SinkArn: `${bucketArn}/${MEETING_AUDIO_PATH}/${meeting.slug}/recording`,
                ChimeSdkMeetingConfiguration: {
                    ArtifactsConfiguration: {
                        Audio: {
                            MuxType: 'AudioOnly',
                        },
                        Video: {
                            State: 'Disabled',
                            MuxType: 'VideoOnly',
                        },
                        Content: {
                            State: 'Disabled',
                            MuxType: 'ContentOnly',
                        },
                    },
                },
            }),
        );

        const mediaPipelineId = response.MediaCapturePipeline?.MediaPipelineId;

        if (!mediaPipelineId) {
            this.logger.error('CreateMediaCapturePipeline returned no MediaPipelineId.', { response });

            throw new exceptions.InternalServerError('Failed to persist media capture pipeline id');
        }

        meeting.chime_media_pipeline_id = mediaPipelineId;
        meeting.chime_media_pipeline_stop_failed_at = null;
        await meeting.save();
    }
}
