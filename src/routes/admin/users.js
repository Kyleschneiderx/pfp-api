import express from 'express';
import * as validations from '../../middlewares/validations/users/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ userControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(userControllerAdmin);

    router.get('/:user_id', resolver.validate(commonValidations.userAccessUserIdValidation(container)).resolve('handleGetUserRoute'));

    router.get(
        '/:user_id/pf-plan-progress',
        resolver.validate(validations.getUserPfPlanProgressValidation(container)).resolve('handleGetUserPfPlanProgressRoute'),
    );

    router.get('/:user_id/survey', resolver.validate(commonValidations.userIdValidation(container)).resolve('handleGetUserSurveyRoute'));

    router.get('/:user_id/schedule', resolver.validate(commonValidations.userIdValidation(container)).resolve('handleGetUserScheduleRoute'));

    router.put(
        '/:user_id/pf-plan/:pfPlan',
        resolver.validate(validations.updatePersonalizedPfPlanValidation(container)).resolve('handleUpdatePersonalizedPfPlan'),
    );

    router.get('/:user_id/pf-plan', resolver.validate(commonValidations.userIdValidation(container)).resolve('handleGetPersonalizedPfPlan'));

    router.post(
        '/:user_id/pf-plan',
        resolver.validate(validations.createPersonalizedPfPlanValidation(container)).resolve('handleCreatePersonalizedPfPlan'),
    );

    router.post('/:user_id/invite', resolver.validate(validations.sendInviteValidation(container)).resolve('handleSendUserInviteRoute'));

    router.post('/', resolver.validate(validations.createUserValidation(container)).resolve('handleCreateUserRoute'));

    router.put('/:user_id', resolver.validate(validations.updateUserValidation(container)).resolve('handleUpdateUserRoute'));

    router.delete('/:user_id', resolver.validate(validations.removeUserValidation(container)).resolve('handleRemoveUserRoute'));

    router.get('/', resolver.validate(validations.getUsersValidation()).resolve('handleGetUsersRoute'));

    router.delete('/:user_id/photo', resolver.validate(commonValidations.userIdValidation(container)).resolve('handleRemoveUserPhotoRoute'));

    return router;
};
