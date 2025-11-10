import express from 'express';

export default ({ practiceControllerAdmin, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(practiceControllerAdmin);

    router.post('/', resolver.resolve('handleCreatePracticeRoute'));

    router.get('/', resolver.resolve('handleGetPracticesRoute'));

    router.get('/:practice', resolver.resolve('handleGetPracticeRoute'));

    router.delete('/:practice', resolver.resolve('handleRemovePracticeRoute'));

    router.put('/:practice', resolver.resolve('handleUpdatePracticeRoute'));

    return router;
};
