import express from 'express';
import * as validations from '../../middlewares/validations/custom-forms/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ customFormControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(customFormControllerAdmin);

    router.get('/', resolver.validate(commonValidations.paginationValidation()).resolve('handleGetCustomFormsRoute'));

    router.get('/:customForm', resolver.resolve('handleGetCustomFormRoute'));

    router.post('/', resolver.validate(validations.createCustomFormValidation()).resolve('handleCreateCustomFormRoute'));

    router.put('/:customForm', resolver.validate(validations.updateCustomFormValidation()).resolve('handleUpdateCustomFormRoute'));

    router.delete('/:customForm', resolver.resolve('handleRemoveCustomFormRoute'));

    return router;
};
