import express from 'express';

export default ({ opengraphController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(opengraphController);

    router.get('/educations/:education', ...resolver.resolve('handleGetEducationOpengraphRoute'));

    router.get('/pf-plans/:pfPlan', ...resolver.resolve('handleGetPfPlanOpengraphRoute'));

    router.get('/providers/:user', ...resolver.resolve('handleGetProviderOpengraphRoute'));

    return router;
};
