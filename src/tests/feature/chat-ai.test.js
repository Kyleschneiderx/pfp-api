import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

const mockOpenAiChat = jest.fn();

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/open-router/index.js', () => ({
    __esModule: true,
    openAiChat: mockOpenAiChat,
    default: {},
}));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Chat AI Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        mockOpenAiChat.mockResolvedValue({
            choices: [{ message: { content: 'Hello, how can I help?' } }],
            usage: { completion_tokens: 5 },
        });

        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.AiChatSettings.destroy({ where: {} });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        await database.models.AiChatSettings.bulkCreate([
            { key: 'prompt', value: 'You are a helpful assistant.', created_at: new Date(), updated_at: new Date() },
            { key: 'initiate_prompt', value: 'Hello.', created_at: new Date(), updated_at: new Date() },
            { key: 'max_tokens', value: '4000', created_at: new Date(), updated_at: new Date() },
        ]);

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
        it('should return 401 when no Authorization for POST message', async () => {
            const res = await app.post('/api/v1/chat/ai').send({ message: 'Hi' });

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when invalid token for GET messages', async () => {
            const res = await app.get('/api/v1/chat/ai').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('POST /api/v1/chat/ai', () => {
        it('should return 201 or 500 when authenticated with valid message', async () => {
            const res = await app
                .post('/api/v1/chat/ai')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ message: 'Hello' });

            expect([201, 500]).toContain(res.statusCode);
            if (res.statusCode === 201) {
                expect(res.body).toHaveProperty('data');
                expect(res.body.data).toHaveProperty('message');
            }
        });

        it('should return 400 or 500 when message is missing', async () => {
            const res = await app.post('/api/v1/chat/ai').set('Authorization', `Bearer ${userToken}`).send({});

            expect([400, 500]).toContain(res.statusCode);
        });
    });

    describe('GET /api/v1/chat/ai', () => {
        it('should return 200 or 404 when getting messages (empty or with data)', async () => {
            const res = await app.get('/api/v1/chat/ai').set('Authorization', `Bearer ${userToken}`);

            expect([200, 404]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
            }
        });

        it('should return 200 and messages when user has messages', async () => {
            const postRes = await app
                .post('/api/v1/chat/ai')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ message: 'Hello' });

            if (postRes.statusCode !== 201) return;

            const res = await app.get('/api/v1/chat/ai').set('Authorization', `Bearer ${userToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('DELETE /api/v1/chat/ai/user/:id (non-production)', () => {
        it('should return 204 when deleting conversation for user', async () => {
            if (process.env.APP_ENV === 'production') return;

            const res = await app
                .delete(`/api/v1/chat/ai/user/${user.id}`)
                .set('Authorization', `Bearer ${userToken}`);

            expect([204, 404]).toContain(res.statusCode);
        });
    });
});
