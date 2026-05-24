import express from 'express';
import * as validations from '../../middlewares/validations/users/index.js';

export default ({ userControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(userControllerAdmin);

    router.get('/:user', resolver.resolve('handleGetUserRoute'));

    router.get('/:user/pf-plan-progress', resolver.resolve('handleGetUserPfPlanProgressRoute'));

    router.get('/:user/survey', resolver.resolve('handleGetUserSurveyRoute'));

    router.get('/:user/custom-forms', resolver.resolve('handleGetUserCustomFormsRoute'));

    router.get('/:user/schedule', resolver.resolve('handleGetUserScheduleRoute'));

    router.put(
        '/:user/pf-plan/:pfPlan',
        resolver.validate(validations.updatePersonalizedPfPlanValidation(container)).resolve('handleUpdatePersonalizedPfPlan'),
    );

    router.get('/:user/pf-plan', resolver.validate(validations.getPersonalizedPfPlanValidation(container)).resolve('handleGetPersonalizedPfPlan'));

    router.post(
        '/:user/pf-plan',
        resolver.validate(validations.createPersonalizedPfPlanValidation(container)).resolve('handleCreatePersonalizedPfPlan'),
    );

    router.post('/:user/invite', resolver.resolve('handleSendUserInviteRoute'));

    router.post('/', resolver.validate(validations.createUserValidation(container)).resolve('handleCreateUserRoute'));

    router.put('/:user', resolver.validate(validations.updateUserValidation(container)).resolve('handleUpdateUserRoute'));

    router.delete('/:user', resolver.resolve('handleRemoveUserRoute'));

    router.get('/', resolver.validate(validations.getUsersValidation()).resolve('handleGetUsersRoute'));

    router.delete('/:user/photo', resolver.resolve('handleRemoveUserPhotoRoute'));

    return router;
};
