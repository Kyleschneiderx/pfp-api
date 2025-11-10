import express from 'express';

export default ({ selectionController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(selectionController);

    router.get('/', resolver.resolve('handleSelectionsRoute'));

    return router;
};
