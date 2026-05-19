import express from 'express';
import * as validations from '../../middlewares/validations/educations/index.js';
import * as commonValidations from '../../middlewares/validations/common/index.js';

export default ({ educationControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(educationControllerAdmin);

    router.get(
        '/',
        resolver
            .validate([...commonValidations.paginationValidation(), ...commonValidations.isOwnFilterValidation()])
            .resolve('handleGetEducationsRoute'),
    );

    router.get('/:education', resolver.resolve('handleGetEducationRoute'));

    router.post('/', resolver.validate(validations.createEducationValidation(container)).resolve('handleCreateEducationRoute'));

    router.put('/:education', resolver.validate(validations.updateEducationValidation(container)).resolve('handleUpdateEducationRoute'));

    router.delete('/:education', resolver.validate(validations.removeEducationValidation(container)).resolve('handleRemoveEducationRoute'));

    return router;
};
