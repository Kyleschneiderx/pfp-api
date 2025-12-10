import express from 'express';
import * as validations from '../../middlewares/validations/users/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyPremiumUser, verifyUser, userController, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(userController);

    router.post('/signup', resolver.validate(validations.signupValidation(container)).resolve('handleUserSignupRoute'));

    router.use(verifyUser);

    router.put('/setup-password', resolver.validate(validations.setupPasswordValidation(container)).resolve('handleSetupPasswordRoute'));

    router.delete('/delete-account', resolver.resolve('handleRemoveUserViaAppRoute'));

    router.put('/:user_id', resolver.validate(validations.updateUserValidation(container)).resolve('handleUpdateUserRoute'));

    router.get('/:user_id', resolver.validate(commonValidations.userAccessUserIdValidation(container)).resolve('handleGetUserRoute'));

    router.post('/:user_id/otp/verify', resolver.validate(commonValidations.oneTimePinValidation(container)).resolve('handleVerifyOtp'));

    router.post('/:user_id/otp', resolver.validate(commonValidations.userAccessUserIdValidation(container)).resolve('handleSendOtpRoute'));

    router.put('/:user_id/survey', resolver.validate(validations.updateUserSurveyAnswerValidation(container)).resolve('handleUpdateUserSurveyRoute'));

    router.get('/:user_id/account-type', resolver.validate(commonValidations.userAccessUserIdValidation(container)).resolve('handleVerifyUserType'));

    router.get(
        '/:user_id/subscription',
        resolver.validate(commonValidations.userAccessUserIdValidation(container)).resolve('handleVerifySubscription'),
    );

    router.put(
        '/:user_id/photo',
        resolver
            .validate(commonValidations.userAccessUserIdValidation(container))
            .validate(commonValidations.photoValidation({ field: 'photo', ...container, isRequired: true }))
            .resolve('handleUploadUserPhotoRoute'),
    );

    router.get('/:user_id/pf-plan-recommended', resolver.resolve('handleGetPfPlanRecommended'));

    router.get('/:user_id/pf-plan-progress/dailies', resolver.resolve('handleGetUserPfPlanProgressDailiesRoute'));

    router.get('/:user_id/pf-plan-progress/dailies/:pfPlanDaily', resolver.resolve('handleGetUserPfPlanProgressDailiesContentsRoute'));

    router.get('/:user_id/pf-plan-progress', resolver.resolve('handleGetUserPfPlanProgressRoute'));

    router.get(
        '/:user_id/pf-plan-progress/old',
        resolver.validate(validations.getUserPfPlanProgressValidation(container)).resolve('handleGetUserPfPlanProgressRouteDeprecated'),
    );

    router.put('/:user_id/password', resolver.validate(validations.changePasswordValidation(container)).resolve('handleChangePasswordRoute'));

    router.get('/:user_id/survey', resolver.validate(commonValidations.userIdValidation(container)).resolve('handleGetUserSurveyRoute'));

    router.get(
        '/:user_id/discovery-call',
        resolver.validate(commonValidations.userIdValidation(container)).resolve('handleGetUserDiscoveryCallRoute'),
    );

    router.get(
        '/:user_id/visit-discount',
        resolver.validate(commonValidations.userIdValidation(container)).resolve('handleGetUserVisitDiscountRoute'),
    );

    router.get(
        '/:user_id/pf-plan-progress/stats',
        resolver
            .middleware(verifyPremiumUser)
            .validate(validations.getUserPfPlanProgressValidation(container))
            .resolve('handleGetUserPfPlanProgressStatisticsRoute'),
    );

    return router;
};
