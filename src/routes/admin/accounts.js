import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';
import * as validations from '../../middlewares/validations/accounts/index.js';
import resolveRoute from '../../middlewares/resolve-route.js';

export default ({ accountControllerAdmin, accountService, password, file, resourceResolver }) => {
    const router = express.Router();

    router.post(
        '/',
        validateInput(validations.createAccountValidation({ accountService, file })),
        resolveRoute(resourceResolver, accountControllerAdmin.handleCreateAccountRoute.bind(accountControllerAdmin)),
    );

    router.get(
        '/',
        validateInput(commonValidations.paginationValidation()),
        resolveRoute(resourceResolver, accountControllerAdmin.handleGetAccountsRoute.bind(accountControllerAdmin)),
    );

    router.get('/:user', resolveRoute(resourceResolver, accountControllerAdmin.handleGetAccountRoute.bind(accountControllerAdmin), 'user'));

    router.delete('/:user', resolveRoute(resourceResolver, accountControllerAdmin.handleRemoveAccountRoute.bind(accountControllerAdmin), 'user'));

    router.put(
        '/:user',
        validateInput(validations.updateAccountValidation({ accountService, file })),
        resolveRoute(resourceResolver, accountControllerAdmin.handleUpdateAccountRoute.bind(accountControllerAdmin), 'user'),
    );

    router.put(
        '/:user/change-password',
        validateInput(validations.changePasswordValidation({ accountService, password })),
        resolveRoute(resourceResolver, accountControllerAdmin.handleChangePasswordRoute.bind(accountControllerAdmin), 'user'),
    );

    router.get(
        '/:user/permissions',
        resolveRoute(resourceResolver, accountControllerAdmin.handleGetAccountPermissionsRoute.bind(accountControllerAdmin), 'user'),
    );

    router.put(
        '/:user/permissions/:permission',
        resolveRoute(resourceResolver, accountControllerAdmin.handleUpdateAccountPermissionRoute.bind(accountControllerAdmin), 'user', 'permission'),
    );

    return router;
};
