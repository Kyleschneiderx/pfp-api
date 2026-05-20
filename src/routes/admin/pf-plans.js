import express from 'express';
import * as validations from '../../middlewares/validations/pf-plans/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ pfPlanControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(pfPlanControllerAdmin);

    router.get(
        '/',
        resolver.validate([...validations.getPfPlansValidation(), ...commonValidations.isOwnFilterValidation()]).resolve('handleGetPfPlansRoute'),
    );

    router.get('/:pfPlan/dailies', resolver.validate(validations.getPfPlanDailiesValidation()).resolve('handleGetPfPlanDailiesRoute'));

    router.post('/:pfPlan/dailies', resolver.validate(validations.createPfPlanDailyValidation(container)).resolve('handleCreatePfPlanDailyRoute'));

    router.get(
        '/:pfPlan/dailies/:pfPlanDaily',
        resolver.validate(validations.getPfPlanDailyValidation(container)).resolve('handleGetPfPlanDailyRoute'),
    );

    router.put(
        '/:pfPlan/dailies/:pfPlanDaily',
        resolver
            .validate(validations.getPfPlanDailyValidation(container))
            .validate(validations.updatePfPlanDailyValidation(container))
            .resolve('handleUpdatePfPlanDailyRoute'),
    );

    router.put(
        '/:pfPlan/dailies/:pfPlanDaily/order',
        resolver
            .validate(validations.getPfPlanDailyValidation(container))
            .validate(validations.reorderPfPlanDailyValidation(container))
            .resolve('handleReorderPfPlanDailyRoute'),
    );

    router.delete(
        '/:pfPlan/dailies/:pfPlanDaily',
        resolver
            .validate(validations.getPfPlanDailyValidation(container))
            .validate(validations.removePfPlanDailyValidation(container))
            .resolve('handleRemovePfPlanDailyRoute'),
    );

    router.get('/:pfPlan', resolver.resolve('handleGetPfPlanRoute'));

    router.post('/', resolver.validate(validations.createPfPlanValidation(container)).resolve('handleCreatePfPlanRoute'));

    router.post('/:pfPlan/duplicate', resolver.validate(validations.duplicatePfPlanValidation(container)).resolve('handleDuplicatePfPlanRoute'));

    router.put('/:pfPlan', resolver.validate(validations.updatePfPlanValidation(container)).resolve('handleUpdatePfPlanRoute'));

    router.delete('/:pfPlan', resolver.validate(validations.removePfPlanValidation(container)).resolve('handleRemovePfPlanRoute'));

    return router;
};
