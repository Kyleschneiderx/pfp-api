import BaseResource from './base-resource.js';

export default class UserFormAnswerResource extends BaseResource {
    toJSON() {
        const { user_id, user_pf_plan_id, pf_plan_daily_id, custom_form_id, questions, answers, encrypt_meta, created_at, updated_at } = this.resource;
        let decryptedAnswers = null;
        if (answers && encrypt_meta?.answers) {
            try {
                const { kid, iv, tag } = encrypt_meta.answers;
                const keyManager = this.resource.sequelize.options.keyManager;
                const decrypted = keyManager.decrypt(kid, iv, tag, answers);
                decryptedAnswers = JSON.parse(decrypted);
            } catch {
                decryptedAnswers = null;
            }
        }
        return {
            id: this.resource.id,
            user_id,
            user_pf_plan_id,
            pf_plan_daily_id,
            custom_form_id,
            questions,
            answers: decryptedAnswers,
            encrypt_meta,
            created_at,
            updated_at,
        };
    }
}
