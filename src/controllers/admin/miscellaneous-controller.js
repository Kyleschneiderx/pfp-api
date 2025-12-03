export default class MiscellaneousController {
    constructor({ miscellaneousService, loggerService, emailService, userService, stripe }) {
        this.miscellaneousService = miscellaneousService;
        this.loggerService = loggerService;
        this.emailService = emailService;
        this.userService = userService;
        this.stripe = stripe;
    }

    async handleGetSurveyQuestionsRoute({ res }) {
        return res.json(await this.miscellaneousService.getSurveyQuestions());
    }
}
