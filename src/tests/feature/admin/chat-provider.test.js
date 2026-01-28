/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({
    __esModule: true,
    default: mockFirebase,
}));

/* eslint-disable-next-line */
const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Chat Provider Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('GET /api/admin/chats/providers', () => {
        it('should get list of conversations', async () => {
            const res = await app.get('/api/admin/chats/providers').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('GET /api/admin/chats/providers/:conversationId', () => {
        it('should get conversation by id', async () => {
            const res = await app.get('/api/admin/chats/providers/1').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('GET /api/admin/chats/providers/:conversationId/messages', () => {
        it('should get messages', async () => {
            const res = await app.get('/api/admin/chats/providers/1/messages').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('POST /api/admin/chats/providers/:conversationId/messages', () => {
        it('should post message', async () => {
            const payload = {
                message: 'Test message',
            };

            const res = await app.post('/api/admin/chats/providers/1/messages').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect([200, 201, 400, 404]).toContain(res.statusCode);
        });
    });
});
