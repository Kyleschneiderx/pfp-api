import * as exceptions from '../exceptions/index.js';

export default class UserFormAnswerService {
    constructor({ database, keyManager, queryBuilder, logger }) {
        this.database = database;
        this.keyManager = keyManager;
        this.queryBuilder = queryBuilder;
        this.logger = logger;
    }

    async findAll({ where = {}, order = [['id', 'ASC']] }) {
        return await this.database.models.UserFormAnswers.findAll({ where, order });
    }

    async findById(id) {
        return await this.database.models.UserFormAnswers.findByPk(id);
    }

    async list(filter) {
        try {
            const builder = this.queryBuilder.init(filter);
            const list = builder.paginateResult(
                await this.database.models.UserFormAnswers.findAndCountAll({
                    nest: true,
                    subQuery: false,
                    distinct: true,
                    where: {
                        ...builder.allowedFilter('user_id'),
                    },
                    include: [
                        {
                            association: 'custom_form',
                            required: false,
                            attributes: ['id', 'name', 'identifier', 'version', 'schema'],
                        },
                        {
                            association: 'pf_plan_daily',
                            required: false,
                            attributes: ['id', 'name', 'day', 'pf_plan_id'],
                        },
                        {
                            association: 'user_pf_plan',
                            required: false,
                            include: [
                                {
                                    association: 'pf_plan',
                                    required: false,
                                    attributes: {
                                        exclude: ['content', 'deleted_at'],
                                    },
                                },
                            ],
                        },
                    ],
                    ...(filter.sort?.length ? builder.allowedSort(['id', 'updated_at']) : { order: [['updated_at', 'DESC']] }),
                    ...builder.allowedPaginate(),
                }),
            );

            list.data.forEach((row) => {
                if (row.encrypt_meta?.answers) row.decryptData();
            });

            return list;
        } catch (error) {
            this.logger.error('Failed to get user form answers list', error);
            throw new exceptions.InternalServerError('Failed to get user form answers list', error);
        }
    }

    async upsert(payload) {
        const { user_id, pf_plan_daily_id, custom_form_id, questions, answers } = payload;

        const [userPfPlan, customForm] = await Promise.all([
            this.database.models.UserPfPlans.findOne({ where: { user_id } }),
            this.database.models.CustomForms.findOne({ where: { id: custom_form_id } }),
        ]);

        const dbTransaction = await this.database.transaction();
        try {
            const existing = await this.database.models.UserFormAnswers.findOne({
                where: { user_id, user_pf_plan_id: userPfPlan.id, pf_plan_daily_id, custom_form_id },
                transaction: dbTransaction,
            });

            const activeKey = this.keyManager.getActiveKey();
            const encrypted = this.keyManager.encrypt(activeKey.key, Buffer.from(JSON.stringify(answers), 'utf8'));
            const encryptMeta = {
                answers: {
                    kid: activeKey.keyId,
                    iv: encrypted.iv,
                    tag: encrypted.tag,
                },
            };

            const result = await this.database.models.UserFormAnswers.upsert(
                {
                    id: existing?.id,
                    user_id,
                    user_pf_plan_id: userPfPlan.id,
                    pf_plan_daily_id,
                    custom_form_id,
                    questions: customForm.schema,
                    answers: encrypted.ciphertext,
                    encrypt_meta: encryptMeta,
                },
                { transaction: dbTransaction },
            );
            await dbTransaction.commit();
            return result;
        } catch (err) {
            await dbTransaction.rollback();
            throw err;
        }
    }
}
