import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/users/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ userController, userService, file, selectionService, password, pfPlanService, exerciseService, educationService }) => {
    const router = express.Router();

    router.get(
        '/:user_id',
        validateInput([commonValidations.userAccessUserIdValidation({ userService })]),
        userController.handleGetUserRoute.bind(userController),
    );

    router.get(
        '/:user_id/pf-plan-progress',
        [validateInput(validations.getUserPfPlanProgressValidation({ userService, pfPlanService }))],
        userController.handleGetUserPfPlanProgressRoute.bind(userController),
    );

    // router.put(
    //     '/:user_id/password',
    //     [validateInput(validations.changePasswordValidation({ userService, password })), verifyUser],
    //     userController.handleChangePasswordRoute.bind(userController),
    // );

    router.get(
        '/:user_id/survey',
        [validateInput([commonValidations.userIdValidation({ userService })])],
        userController.handleGetUserSurveyRoute.bind(userController),
    );

    router.get(
        '/:user_id/schedule',
        validateInput([commonValidations.userIdValidation({ userService })]),
        userController.handleGetUserScheduleRoute.bind(userController),
    );

    router.put(
        '/:user_id/pf-plan/:id',
        validateInput(
            validations.updatePersonalizedPfPlanValidation({ pfPlanService, exerciseService, selectionService, file, educationService, userService }),
        ),
        userController.handleUpdatePersonalizedPfPlan.bind(userController),
    );

    router.get(
        '/:user_id/pf-plan',
        validateInput([commonValidations.userIdValidation({ userService })]),
        userController.handleGetPersonalizedPfPlan.bind(userController),
    );

    router.post(
        '/:user_id/pf-plan',
        validateInput(
            validations.createPersonalizedPfPlanValidation({ pfPlanService, exerciseService, selectionService, file, educationService, userService }),
        ),
        userController.handleCreatePersonalizedPfPlan.bind(userController),
    );

    router.post(
        '/:user_id/invite',
        validateInput([validations.sendInviteValidation({ userService })]),
        userController.handleSendUserInviteRoute.bind(userController),
    );

    router.post(
        '/',
        validateInput(validations.createUserValidation({ userService, file, selectionService })),
        userController.handleCreateUserRoute.bind(userController),
    );

    router.put(
        '/:user_id',
        validateInput(validations.updateUserValidation({ userService, file, selectionService })),
        userController.handleUpdateUserRoute.bind(userController),
    );

    router.delete(
        '/:user_id',
        validateInput(validations.removeUserValidation({ userService })),
        userController.handleRemoveUserRoute.bind(userController),
    );

    router.get('/', validateInput(validations.getUsersValidation()), userController.handleGetUsersRoute.bind(userController));

    router.delete(
        '/:user_id/photo',
        validateInput([commonValidations.userIdValidation({ userService })]),
        userController.handleRemoveUserPhotoRoute.bind(userController),
    );

    return router;
};
