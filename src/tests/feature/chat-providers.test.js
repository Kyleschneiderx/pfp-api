import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Chat Providers Feature (v1)', () => {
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
        it('should return 401 when no Authorization for GET conversations', async () => {
            const res = await app.get('/api/v1/chats/providers');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when invalid token for GET conversation by id', async () => {
            const res = await app.get('/api/v1/chats/providers/1').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/chats/providers', () => {
        it('should return 200 and list of conversations when authenticated', async () => {
            const res = await app.get('/api/v1/chats/providers').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toBeDefined();
        });
    });

    describe('GET /api/v1/chats/providers/:conversationId', () => {
        it('should return 200 or 404 when getting conversation by id', async () => {
            const res = await app.get('/api/v1/chats/providers/mock-room-1').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('GET /api/v1/chats/providers/:conversationId/messages', () => {
        it('should return 200 or 404 when getting conversation messages', async () => {
            const res = await app
                .get('/api/v1/chats/providers/mock-room-1/messages')
                .set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('POST /api/v1/chats/providers/:conversationId/messages', () => {
        it('should return 201 or 404 when posting message to conversation', async () => {
            const res = await app
                .post('/api/v1/chats/providers/mock-room-1/messages')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ message: 'Test message' });

            expect([201, 404]).toContain(res.statusCode);
        });
    });
});
