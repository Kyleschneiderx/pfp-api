import express from 'express';
import validateInput from '../../middlewares/validate-input.js';
import * as validations from '../../middlewares/validations/availabilities/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ verifyAdmin, availabilityController, availabilityService }) => {
    const router = express.Router();

    router.use(verifyAdmin);

    router.post(
        '/',
        validateInput(validations.createAvailabilityValidation()),
        availabilityController.handleCreateAvailabilityRoute.bind(availabilityController),
    );

    router.get(
        '/',
        validateInput(validations.getAvailabilitiesValidation()),
        availabilityController.handleGetAvailabilitiesRoute.bind(availabilityController),
    );

    router.get(
        '/:id',
        validateInput([commonValidations.availabilityIdValidation({ availabilityService })]),
        availabilityController.handleGetAvailabilityRoute.bind(availabilityController),
    );

    router.delete(
        '/:id',
        validateInput([commonValidations.availabilityIdValidation({ availabilityService })]),
        availabilityController.handleRemoveAvailabilityRoute.bind(availabilityController),
    );

    router.put(
        '/:id',
        validateInput(validations.updateAvailabilityValidation({ availabilityService })),
        availabilityController.handleUpdateAvailabilityRoute.bind(availabilityController),
    );

    return router;
};
