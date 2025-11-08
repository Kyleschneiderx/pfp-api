import express from 'express';

export default ({ chatAiController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(chatAiController);

    router.post('/', resolver.resolve('handlePostMessage'));

    router.get('/', resolver.resolve('handleGetMessages'));

    if (process.env.APP_ENV !== 'production') {
        router.delete('/user/:id', resolver.resolve('handleDeleteConversation'));
    }

    return router;
};
