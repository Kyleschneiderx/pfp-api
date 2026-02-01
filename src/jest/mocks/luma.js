import { jest } from '@jest/globals';

export const mockLuma = {
    getEvent: jest.fn(),
    getGuest: jest.fn(),
    getGuests: jest.fn(),
    listEventCoupons: jest.fn(),
    listTicketTypes: jest.fn(),
    getTicketType: jest.fn(),
    listEvents: jest.fn(),
    listPersonTags: jest.fn(),
    lookupEvent: jest.fn(),
    listPeople: jest.fn(),
    listCalendarCoupons: jest.fn(),
};

export default mockLuma;
