import express from 'express';
import * as validations from '../../middlewares/validations/pf-plans/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ pfPlanControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(pfPlanControllerAdmin);

    router.get('/', resolver.validate(validations.getPfPlansValidation()).resolve('handleGetPfPlansRoute'));

    router.get('/:id', resolver.validate(commonValidations.pfPlanIdValidation(container)).resolve('handleGetPfPlanRoute'));

    router.post('/', resolver.validate(validations.createPfPlanValidation(container)).resolve('handleCreatePfPlanRoute'));

    router.post('/:id/duplicate', resolver.validate(commonValidations.pfPlanIdValidation(container)).resolve('handleDuplicatePfPlanRoute'));

    router.put('/:id', resolver.validate(validations.updatePfPlanValidation(container)).resolve('handleUpdatePfPlanRoute'));

    router.delete('/:id', resolver.validate(commonValidations.pfPlanIdValidation(container)).resolve('handleRemovePfPlanRoute'));

    return router;
};
