import express from 'express';
import * as commonValidations from '../../middlewares/validations/common/index.js';
import * as validations from '../../middlewares/validations/accounts/index.js';

export default ({ accountControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(accountControllerAdmin);

    router.post('/', resolver.validate(validations.createAccountValidation(container)).resolve('handleCreateAccountRoute'));

    router.get('/', resolver.validate(commonValidations.paginationValidation()).resolve('handleGetAccountsRoute'));

    router.get('/:user', resolver.resolve('handleGetAccountRoute'));

    router.get('/:user/addresses', resolver.resolve('handleGetAccountAddressesRoute'));

    router.post(
        '/:user/addresses',
        resolver.validate(validations.createAccountAddressValidation(container)).resolve('handleCreateAccountAddressRoute'),
    );

    router.put(
        '/:user/addresses',
        resolver.validate(validations.updateAccountAddressesValidation(container)).resolve('handleUpdateAccountAddressesRoute'),
    );

    router.put(
        '/:user/addresses/:address',
        resolver.validate(validations.createAccountAddressValidation(container)).resolve('handleUpdateAccountAddressRoute'),
    );

    router.delete(
        '/:user/addresses/:address',
        resolver.resolve('handleDeleteAccountAddressRoute'),
    );

    router.get('/:user/settings', resolver.resolve('handleGetAccountSettingsRoute'));

    router.put(
        '/:user/settings',
        resolver.validate(validations.updateAccountSettingsValidation(container)).resolve('handleUpdateAccountSettingsRoute'),
    );

    router.delete('/:user', resolver.resolve('handleRemoveAccountRoute'));

    router.put('/:user', resolver.validate(validations.updateAccountValidation(container)).resolve('handleUpdateAccountRoute'));

    router.get('/:user/schedule', resolver.resolve('handleGetAccountScheduleRoute'));

    router.put('/:user/change-password', resolver.validate(validations.changePasswordValidation(container)).resolve('handleChangePasswordRoute'));

    router.delete('/:user/reset-2fa', resolver.resolve('handleResetTwoFactorAuthenticationRoute'));

    router.get('/:user/permissions', resolver.resolve('handleGetAccountPermissionsRoute'));

    router.put('/:user/permissions/:permission', resolver.resolve('handleUpdateAccountPermissionRoute'));

    return router;
};
