import express from 'express';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ customFormController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(customFormController);

    router.get('/', resolver.validate(commonValidations.paginationValidation()).resolve('handleGetCustomFormsRoute'));

    router.get('/:customForm', resolver.resolve('handleGetCustomFormRoute'));

    return router;
};
