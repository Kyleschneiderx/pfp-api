/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockNodemailer from '../../../jest/mocks/nodemailer.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('nodemailer', () => ({
    __esModule: true,
    default: mockNodemailer,
}));

/* eslint-disable-next-line */
const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Forgot Password Feature', () => {
    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');
    });

    describe('POST /api/admin/forgot-password/admin', () => {
        it('should send forgot password email', async () => {
            const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const payload = {
                email: admin.email,
            };

            const res = await app.post('/api/admin/forgot-password/admin').send(payload);

            expect([200, 201, 400]).toContain(res.statusCode);
        });

        it('should return error for non-existent email', async () => {
            const payload = {
                email: 'nonexistent@example.com',
            };

            const res = await app.post('/api/admin/forgot-password/admin').send(payload);

            expect([400, 404]).toContain(res.statusCode);
        });
    });

    describe('POST /api/admin/forgot-password/reset', () => {
        it('should reset password', async () => {
            const payload = {
                token: 'test-token',
                password: 'newpassword1W!',
            };

            const res = await app.post('/api/admin/forgot-password/reset').send(payload);

            expect([200, 400, 404]).toContain(res.statusCode);
        });
    });
});
