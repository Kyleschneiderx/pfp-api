import express from 'express';
import * as validations from '../../middlewares/validations/bladder-diary/index.js';

export default ({ verifyUser, bladderDiaryController, routeResolver, ...container }) => {
    const router = express.Router();

    router.use(verifyUser);

    const resolver = routeResolver.create(bladderDiaryController);

    router.put('/', resolver.validate(validations.upsertBladderDiaryValidation()).resolve('handleUpsertBladderDiaryRoute'));

    router.get('/', resolver.validate(validations.getBladderDiaryListValidation(container)).resolve('handleGetBladderDiaryListRoute'));

    router.get('/:bladderDiary', resolver.resolve('handleGetBladderDiaryRoute'));

    router.delete('/:bladderDiary', resolver.resolve('handleRemoveBladderDiaryRoute'));

    return router;
};
