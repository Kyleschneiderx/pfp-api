import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockLuma from '../../jest/mocks/luma.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/luma/index.js', () => ({ __esModule: true, default: mockLuma }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Events Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        mockLuma.listEvents.mockResolvedValue({ entries: [{ event: { id: '1', name: 'Test Event' } }], next_page_id: null, has_more: false });
        mockLuma.getEvent.mockResolvedValue({ id: 'evt-1', name: 'Test Event' });
        mockLuma.getGuest.mockResolvedValue({ email: 'guest@test.com' });
        mockLuma.getGuests.mockResolvedValue({ data: [] });
        mockLuma.listEventCoupons.mockResolvedValue({ data: [] });
        mockLuma.listTicketTypes.mockResolvedValue({ data: [] });
        mockLuma.getTicketType.mockResolvedValue({ id: 'tt-1' });
        mockLuma.listPersonTags.mockResolvedValue({ data: [] });
        mockLuma.lookupEvent.mockResolvedValue({ id: 'evt-1', slug: 'test-event' });
        mockLuma.listPeople.mockResolvedValue({ data: [] });
        mockLuma.listCalendarCoupons.mockResolvedValue({ data: [] });

        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        user = await userFactory.create();
        await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });
        const loginRes = await app.post('/api/v1/auths/login/user').send({
            email: user.email,
            password: user.password,
        });
        expect(loginRes.statusCode).toBe(200);
        userToken = loginRes.body.token.access;
    });

    describe('Unauthorized access', () => {
        it('should return 401 when no Authorization for GET events', async () => {
            const res = await app.get('/api/v1/events');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when invalid token for GET events', async () => {
            const res = await app.get('/api/v1/events').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/events', () => {
        it('should return 200 and list of events when authenticated', async () => {
            const res = await app.get('/api/v1/events').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('next_page_id');
            expect(res.body).toHaveProperty('page_items');
            expect(res.body).toHaveProperty('has_next_page');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(mockLuma.listEvents).toHaveBeenCalled();
        });

        it('should return 500 when Luma API fails', async () => {
            mockLuma.listEvents.mockRejectedValueOnce(new Error('Luma API error'));

            const res = await app.get('/api/v1/events').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(500);
        });
    });

    describe('GET /api/v1/events/:event', () => {
        it('should return 200 and event when slug is valid', async () => {
            const res = await app.get('/api/v1/events/test-slug').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', 'evt-1');
            expect(res.body).toHaveProperty('name', 'Test Event');
            expect(mockLuma.getEvent).toHaveBeenCalledWith({ id: 'test-slug' });
        });

        it('should return 500 when Luma API fails', async () => {
            mockLuma.getEvent.mockRejectedValueOnce(new Error('Not found'));

            const res = await app.get('/api/v1/events/bad-slug').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(500);
        });
    });

    describe('GET /api/v1/events/guest/get', () => {
        it('should return 200 when slug and email provided', async () => {
            const res = await app
                .get('/api/v1/events/guest/get')
                .query({ slug: 'test-event', email: 'guest@test.com' })
                .set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('email', 'guest@test.com');
            expect(mockLuma.getGuest).toHaveBeenCalled();
        });
    });

    describe('GET /api/v1/events/guests/get', () => {
        it('should return 200 with guests list', async () => {
            const res = await app.get('/api/v1/events/guests/get').query({ slug: 'test-event' }).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(mockLuma.getGuests).toHaveBeenCalled();
        });
    });

    describe('GET /api/v1/events/lookup', () => {
        it('should return 200 when slug provided', async () => {
            const res = await app.get('/api/v1/events/lookup').query({ slug: 'test-event' }).set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toBeDefined();
        });
    });
});
