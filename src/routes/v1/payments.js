import express from 'express';

export default ({ paymentController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(paymentController);

    router.get('/cards', resolver.resolve('handleGetCardsRoute'));

    router.post('/cards', resolver.resolve('handleSetupCardRoute'));

    router.post('/checkout', resolver.resolve('handleCreateCheckoutSessionRoute'));

    router.get('/products', resolver.resolve('handleGetProductsRoute'));

    router.get('/cards/default', resolver.resolve('handleGetDefaultCardRoute'));

    router.put('/cards/default', resolver.resolve('handleUpdateDefaultCardRoute'));

    router.get('/prices/visit', resolver.resolve('handleGetVisitPricesRoute'));

    return router;
};
