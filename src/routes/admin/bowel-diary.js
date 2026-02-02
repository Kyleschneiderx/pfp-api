import express from 'express';
import * as validations from '../../middlewares/validations/bowel-diary/index.js';

export default ({ bowelDiaryControllerAdmin, routeResolver, ...container }) => {
    const router = express.Router();

    const resolver = routeResolver.create(bowelDiaryControllerAdmin);

    router.get('/', resolver.validate(validations.getBowelDiaryListValidation(container)).resolve('handleGetBowelDiaryListRoute'));

    router.get('/:bowelDiary', resolver.resolve('handleGetBowelDiaryRoute'));

    router.delete('/:bowelDiary', resolver.resolve('handleRemoveBowelDiaryRoute'));

    return router;
};
