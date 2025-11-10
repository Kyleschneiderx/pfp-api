import express from 'express';
import * as validations from '../../middlewares/validations/pf-plans/index.js';

export default ({ pfPlanControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(pfPlanControllerAdmin);

    router.get('/', resolver.validate(validations.getPfPlansValidation()).resolve('handleGetPfPlansRoute'));

    router.get('/:pfPlan', resolver.resolve('handleGetPfPlanRoute'));

    router.post('/', resolver.validate(validations.createPfPlanValidation(container)).resolve('handleCreatePfPlanRoute'));

    router.post('/:pfPlan/duplicate', resolver.resolve('handleDuplicatePfPlanRoute'));

    router.put('/:pfPlan', resolver.validate(validations.updatePfPlanValidation(container)).resolve('handleUpdatePfPlanRoute'));

    router.delete('/:pfPlan', resolver.resolve('handleRemovePfPlanRoute'));

    return router;
};
