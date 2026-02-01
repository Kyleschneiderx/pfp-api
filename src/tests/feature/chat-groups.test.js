import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Chat Groups Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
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
        it('should return 401 when no Authorization for GET groups', async () => {
            const res = await app.get('/api/v1/chats/groups');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when invalid token for GET group by id', async () => {
            const res = await app.get('/api/v1/chats/groups/1').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/chats/groups', () => {
        it('should return 200 and list of groups when authenticated', async () => {
            const res = await app.get('/api/v1/chats/groups').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toBeDefined();
        });
    });

    describe('GET /api/v1/chats/groups/:conversationId', () => {
        it('should return 200 or 404 when getting group by id', async () => {
            const res = await app.get('/api/v1/chats/groups/mock-room-1').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('POST /api/v1/chats/groups/:conversationId/participants/:participantId', () => {
        it('should return 204 or 403 when joining group as participant', async () => {
            const res = await app
                .post(`/api/v1/chats/groups/mock-room-1/participants/${user.id}`)
                .set('Authorization', `Bearer ${userToken}`);

            expect([204, 403, 404]).toContain(res.statusCode);
        });
    });

    describe('POST /api/v1/chats/groups/:conversationId/messages', () => {
        it('should return 201 or 403/404 when posting message to group', async () => {
            const res = await app
                .post('/api/v1/chats/groups/mock-room-1/messages')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ message: 'Test message' });

            expect([201, 403, 404]).toContain(res.statusCode);
        });
    });

    describe('GET /api/v1/chats/groups/:conversationId/messages', () => {
        it('should return 200 or 403/404 when getting group messages', async () => {
            const res = await app
                .get('/api/v1/chats/groups/mock-room-1/messages')
                .set('Authorization', `Bearer ${userToken}`);

            expect([200, 403, 404]).toContain(res.statusCode);
        });
    });
});
