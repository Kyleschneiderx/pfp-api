import express from 'express';
import * as middlewares from '../../middlewares/index.js';

export default ({ userFormAnswerController, routeResolver }) => {
    const router = express.Router();
    const resolver = routeResolver.create(userFormAnswerController);

    // Admin requires verifyAdmin middleware
    const verifyAdmin = middlewares.verifyAdmin();

    router.use(verifyAdmin);

    router.get('/', resolver.resolve('handleGetUserFormAnswersRoute'));
    router.get('/:userFormAnswer', resolver.resolve('handleGetUserFormAnswerRoute'));
    router.post('/', resolver.resolve('handleCreateOrUpdateUserFormAnswerRoute'));
    return router;
};
