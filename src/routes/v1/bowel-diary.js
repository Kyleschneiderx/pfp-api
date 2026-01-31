import express from 'express';
import * as validations from '../../middlewares/validations/bowel-diary/index.js';

export default ({ verifyUser, bowelDiaryController, routeResolver, ...container }) => {
    const router = express.Router();

    router.use(verifyUser);

    const resolver = routeResolver.create(bowelDiaryController);

    router.put('/', resolver.validate(validations.upsertBowelDiaryValidation()).resolve('handleUpsertBowelDiaryRoute'));

    router.get('/', resolver.validate(validations.getBowelDiaryListValidation(container)).resolve('handleGetBowelDiaryListRoute'));

    router.get('/:bowelDiary', resolver.resolve('handleGetBowelDiaryRoute'));

    router.delete('/:bowelDiary', resolver.resolve('handleRemoveBowelDiaryRoute'));

    return router;
};
