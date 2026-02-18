export default class UserFormAnswerController {
    constructor({ userFormAnswerService, loggerService }) {
        this.service = userFormAnswerService;
        this.logger = loggerService;
    }

    async handleGetUserFormAnswersRoute({ req, res }) {
        const results = await this.service.findAll({});
        return res.json({ data: results });
    }

    async handleGetUserFormAnswerRoute({ req, res, userFormAnswer }) {
        return res.json({ data: userFormAnswer });
    }

    async handleCreateOrUpdateUserFormAnswerRoute({ req, res }) {
        const { pf_plan_daily_id, custom_form_id, answers } = req.body;
        const result = await this.service.upsert({
            user_id: req.auth.user_id,
            pf_plan_daily_id,
            custom_form_id,
            answers: answers,
        });
        return res.json({ data: result });
    }
}
