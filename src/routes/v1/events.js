import express from 'express';

export default ({ eventController, routeResolver }) => {
    const router = express.Router();

    const resolver = routeResolver.create(eventController);

    router.get('/', resolver.resolve('handleListEventsRoute'));

    router.get('/:event', resolver.resolve('handleGetEventRoute'));

    router.get('/guest/get', resolver.resolve('handleGetGuestRoute'));

    router.get('/guests/get', resolver.resolve('handleGetGuestsRoute'));

    router.get('/coupons/list', resolver.resolve('handleListEventCouponsRoute'));

    router.get('/ticket-types/list', resolver.resolve('handleListTicketTypesRoute'));

    router.get('/ticket-type/get', resolver.resolve('handleGetTicketTypeRoute'));

    router.get('/person-tags/list', resolver.resolve('handleListPersonTagsRoute'));

    router.get('/lookup', resolver.resolve('handleLookupEventRoute'));

    router.get('/people/list', resolver.resolve('handleListPeopleRoute'));

    router.get('/calendar-coupons/list', resolver.resolve('handleListCalendarCouponsRoute'));

    return router;
};
