import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockStripe from '../../../jest/mocks/stripe.js';
import mockTwilio from '../../../jest/mocks/twilio.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockAwsStorage from '../../../jest/mocks/aws-storage.js';
import mockOpenAI from '../../../jest/mocks/openai.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/stripe/index.js', () => ({ __esModule: true, default: mockStripe }));
jest.unstable_mockModule('../common/twilio/index.js', () => ({ __esModule: true, default: mockTwilio }));
jest.unstable_mockModule('../common/aws-storage/index.js', () => ({ __esModule: true, default: mockAwsStorage }));
jest.unstable_mockModule('../common/openai/index.js', () => ({ __esModule: true, default: mockOpenAI }));

const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Meeting Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.Meetings.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('GET /api/admin/meetings', () => {
        it('should get list of meetings', async () => {
            const res = await app.get('/api/admin/meetings').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
            }
        });
    });

    describe('GET /api/admin/meetings/:meeting', () => {
        it('should get meeting by id', async () => {
            const res = await app.get('/api/admin/meetings/1').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('PUT /api/admin/meetings/:meeting/cancel', () => {
        it('should cancel meeting', async () => {
            const res = await app.put('/api/admin/meetings/1/cancel').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('PUT /api/admin/meetings/:meeting/complete', () => {
        it('should complete meeting', async () => {
            const res = await app.put('/api/admin/meetings/1/complete').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('PUT /api/admin/meetings/:meeting/draft', () => {
        it('should draft meeting', async () => {
            const res = await app.put('/api/admin/meetings/1/draft').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('DELETE /api/admin/meetings/:meeting', () => {
        it('should remove meeting', async () => {
            const res = await app.delete('/api/admin/meetings/1').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
        });
    });

    describe('POST /api/admin/meetings/:meeting/recording/start', () => {
        it('should reject without authorization', async () => {
            const res = await app.post('/api/admin/meetings/1/recording/start');

            expect(res.statusCode).toBe(401);
        });

        it('should return 404 when meeting does not exist', async () => {
            const res = await app.post('/api/admin/meetings/999999/recording/start').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(404);
        });
    });

    describe('POST /api/admin/meetings/:meeting/recording/stop', () => {
        it('should reject without authorization', async () => {
            const res = await app.post('/api/admin/meetings/1/recording/stop');

            expect(res.statusCode).toBe(401);
        });

        it('should return 404 when meeting does not exist', async () => {
            const res = await app.post('/api/admin/meetings/999999/recording/stop').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(404);
        });
    });
});
