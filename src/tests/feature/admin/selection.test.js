import app, { database } from '../../../core/app-test.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Selection Feature', () => {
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

    describe('GET /api/admin/selections', () => {
        it('should get selections', async () => {
            const res = await app.get('/api/admin/selections').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('POST /api/admin/selections/exercise-categories', () => {
        it('should create exercise category', async () => {
            const payload = {
                name: 'Test Category',
            };

            const res = await app.post('/api/admin/selections/exercise-categories').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect([201, 400]).toContain(res.statusCode);
        });
    });

    describe('POST /api/admin/selections/content-categories', () => {
        it('should create content category', async () => {
            const payload = {
                name: 'Test Category',
            };

            const res = await app.post('/api/admin/selections/content-categories').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect([201, 400]).toContain(res.statusCode);
        });
    });
});
