import express from 'express';
import * as validations from '../../middlewares/validations/custom-forms/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ customFormControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(customFormControllerAdmin);

    router.get(
        '/',
        resolver
            .validate([...commonValidations.paginationValidation(), ...commonValidations.isOwnFilterValidation()])
            .resolve('handleGetCustomFormsRoute'),
    );

    router.get('/:customForm', resolver.resolve('handleGetCustomFormRoute'));

    router.post('/', resolver.validate(validations.createCustomFormValidation()).resolve('handleCreateCustomFormRoute'));

    router.put('/:customForm', resolver.validate(validations.updateCustomFormValidation(container)).resolve('handleUpdateCustomFormRoute'));

    router.delete('/:customForm', resolver.validate(validations.removeCustomFormValidation(container)).resolve('handleRemoveCustomFormRoute'));

    return router;
};
