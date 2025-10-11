import express from 'express';

export default ({ paymentController, verifyUser, verifyAdmin }) => {
    const router = express.Router();

    router.get('/cards', [verifyUser], paymentController.handleGetCardsRoute.bind(paymentController));

    router.post('/cards', [verifyUser], paymentController.handleSetupCardRoute.bind(paymentController));

    router.get('/cards/default', [verifyUser], paymentController.handleGetDefaultCardRoute.bind(paymentController));

    router.put('/cards/default', [verifyUser], paymentController.handleUpdateDefaultCardRoute.bind(paymentController));

    router.get('/prices/visit', paymentController.handleGetVisitPricesRoute.bind(paymentController));

    router.use(verifyAdmin);

    return router;
};
