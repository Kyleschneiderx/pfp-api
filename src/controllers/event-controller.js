import { REPORT_DEFAULT_ITEMS } from '../constants/index.js';

export default class EventController {
    constructor({ eventService, loggerService }) {
        this.eventService = eventService;
        this.loggerService = loggerService;
    }

    async handleGetEventRoute({ req, res }) {
        const event = await this.eventService.getEvent({
            id: req.params.event,
        });

        return res.json(event);
    }

    async handleGetGuestRoute({ req, res }) {
        const guest = await this.eventService.getGuest(req.query);

        return res.json(guest);
    }

    async handleGetGuestsRoute({ req, res }) {
        const guests = await this.eventService.getGuests(req.query);

        return res.json(guests);
    }

    async handleListEventCouponsRoute({ req, res }) {
        const coupons = await this.eventService.listEventCoupons(req.query);

        return res.json(coupons);
    }

    async handleListTicketTypesRoute({ req, res }) {
        const ticketTypes = await this.eventService.listTicketTypes(req.query);

        return res.json(ticketTypes);
    }

    async handleGetTicketTypeRoute({ req, res }) {
        const ticketType = await this.eventService.getTicketType(req.query);

        return res.json(ticketType);
    }

    async handleListEventsRoute({ req, res }) {
        const events = await this.eventService.listEvents({
            pagination_limit: Number(req.query.page_items ?? REPORT_DEFAULT_ITEMS),
            pagination_cursor: req.query.next_page_id,
            after: new Date().toISOString(),
        });

        return res.json(events);
    }

    async handleListPersonTagsRoute({ req, res }) {
        const tags = await this.eventService.listPersonTags(req.query);

        return res.json(tags);
    }

    async handleLookupEventRoute({ req, res }) {
        const event = await this.eventService.lookupEvent(req.query);

        return res.json(event);
    }

    async handleListPeopleRoute({ req, res }) {
        const people = await this.eventService.listPeople(req.query);

        return res.json(people);
    }

    async handleListCalendarCouponsRoute({ req, res }) {
        const coupons = await this.eventService.listCalendarCoupons(req.query);

        return res.json(coupons);
    }
}
