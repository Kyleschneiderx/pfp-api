import express from 'express';
import * as validations from '../../middlewares/validations/user-form-answers/index.js';

export default ({ userFormAnswerController, routeResolver, database }) => {
    const router = express.Router();
    const resolver = routeResolver.create(userFormAnswerController);

    // Public endpoint for creating/updating answers
    router.get('/', resolver.resolve('handleGetUserFormAnswersRoute'));
    router.get('/:userFormAnswer', resolver.resolve('handleGetUserFormAnswerRoute'));
    router.put('/', resolver.validate(validations.upsertUserFormAnswerValidation({ database })).resolve('handleCreateOrUpdateUserFormAnswerRoute'));
    return router;
};
