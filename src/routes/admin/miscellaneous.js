import express from 'express';

export default ({ miscellaneousControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(miscellaneousControllerAdmin);

    router.get('/survey', resolver.resolve('handleGetSurveyQuestionsRoute'));

    return router;
};
