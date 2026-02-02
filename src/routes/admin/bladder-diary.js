import express from 'express';
import * as validations from '../../middlewares/validations/bladder-diary/index.js';

export default ({ bladderDiaryControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(bladderDiaryControllerAdmin);

    router.get('/', resolver.validate(validations.getBladderDiaryListValidation(container)).resolve('handleGetBladderDiaryListRoute'));

    router.get('/:bladderDiary', resolver.resolve('handleGetBladderDiaryRoute'));

    router.delete('/:bladderDiary', resolver.resolve('handleRemoveBladderDiaryRoute'));

    return router;
};
