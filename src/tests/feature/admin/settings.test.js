import app, { database } from '../../../core/app-test.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Settings Feature', () => {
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

    describe('GET /api/admin/settings/ai-coach', () => {
        it('should get AI coach settings', async () => {
            const res = await app.get('/api/admin/settings/ai-coach').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('PUT /api/admin/settings/ai-coach', () => {
        it('should update AI coach settings', async () => {
            const payload = {
                name: 'Test Coach',
            };

            const res = await app.put('/api/admin/settings/ai-coach').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
        });
    });
});
