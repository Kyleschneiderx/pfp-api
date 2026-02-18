export default class UserFormAnswerService {
    constructor({ database, keyManager }) {
        this.database = database;
        this.keyManager = keyManager;
    }

    async findAll({ where = {}, order = [['id', 'ASC']] }) {
        return await this.database.models.UserFormAnswers.findAll({ where, order });
    }

    async findById(id) {
        return await this.database.models.UserFormAnswers.findByPk(id);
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
