import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockS3Client, { mockS3, mockS3PreSigner } from '../../../jest/mocks/aws-s3.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockAwsStorage from '../../../jest/mocks/aws-storage.js';
import { adminUserFactory, pfPlanFactory, userFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/aws-s3/index.js', () => ({
    __esModule: true,
    default: mockS3Client,
    s3: mockS3,
    s3PreSigner: mockS3PreSigner,
}));
jest.unstable_mockModule('../common/aws-storage/index.js', () => ({ __esModule: true, default: mockAwsStorage }));

const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin PF Plan Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.PfPlans.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/pf-plans', () => {
        it('should return 400 when required fields missing', async () => {
            const res = await app.post('/api/admin/pf-plans').set('Authorization', `Bearer ${adminToken}`).send({
                name: 'Test PF Plan',
                description: 'Test Description',
                status_id: 5,
            });

            expect(res.statusCode).toBe(400);
        });

        it('should create pf plan without photo using default image', async () => {
            const name = `No Photo PF Plan ${Date.now()}`;
            const res = await app.post('/api/admin/pf-plans').set('Authorization', `Bearer ${adminToken}`).type('form').send({
                name,
                description: 'Test Description',
                content: 'Content',
                status_id: 4,
                is_custom: 'false',
            });

            expect(res.statusCode).toBe(201);
            expect(res.body.photo).toBeTruthy();
        });
    });

    describe('GET /api/admin/pf-plans', () => {
        it('should get list of pf plans', async () => {
            await pfPlanFactory.create(2);

            const res = await app.get('/api/admin/pf-plans').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });
    });

    describe('GET /api/admin/pf-plans/:pfPlan', () => {
        it('should get pf plan by id', async () => {
            const pfPlan = await pfPlanFactory.create();

            const res = await app.get(`/api/admin/pf-plans/${pfPlan.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', pfPlan.id);
            expect(res.body).toHaveProperty('name', pfPlan.name);
        });
    });

    describe('PUT /api/admin/pf-plans/:pfPlan', () => {
        it('should update pf plan', async () => {
            const pfPlan = await pfPlanFactory.create();

            const res = await app.put(`/api/admin/pf-plans/${pfPlan.id}`).set('Authorization', `Bearer ${adminToken}`).send({
                name: 'Updated PF Plan',
                description: 'Updated',
                content: 'Content',
                status_id: 4,
                is_custom: false,
            });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', pfPlan.id);
            expect(res.body).toHaveProperty('name', 'Updated PF Plan');
        });
    });

    describe('DELETE /api/admin/pf-plans/:pfPlan', () => {
        async function loginAs(roleId) {
            const user = await adminUserFactory.create(1, { role_id: roleId });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: user.email,
                password: user.password,
            });
            return { user, token: loginRes.body.token.access };
        }

        it('should remove pf plan', async () => {
            const pfPlan = await pfPlanFactory.create();

            const res = await app.delete(`/api/admin/pf-plans/${pfPlan.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed PF plan.');
        });

        it('forbids provider from deleting template pf plan without user_id', async () => {
            const { user, token } = await loginAs(ROLES.PROVIDER);
            const pfPlan = await pfPlanFactory.create(1);
            await pfPlan.update({ provider_id: user.id });

            const res = await app.delete(`/api/admin/pf-plans/${pfPlan.id}`).set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(400);
        });

        it('allows provider to delete pf plan when user_id is set', async () => {
            const { token } = await loginAs(ROLES.PROVIDER);
            const patient = await userFactory.create();
            const pfPlan = await pfPlanFactory.create(1, { user_id: patient.id });

            const res = await app.delete(`/api/admin/pf-plans/${pfPlan.id}`).set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('POST /api/admin/pf-plans/:pfPlan/duplicate', () => {
        async function loginAs(roleId) {
            const user = await adminUserFactory.create(1, { role_id: roleId });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: user.email,
                password: user.password,
            });
            return { user, token: loginRes.body.token.access };
        }

        it('should duplicate pf plan', async () => {
            const pfPlan = await pfPlanFactory.create();

            const res = await app.post(`/api/admin/pf-plans/${pfPlan.id}/duplicate`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body.id).not.toBe(pfPlan.id);
        });

        it('allows provider to duplicate own pf plan', async () => {
            const { user, token } = await loginAs(ROLES.PROVIDER);
            const pfPlan = await pfPlanFactory.create(1);
            await pfPlan.update({ provider_id: user.id });

            const res = await app.post(`/api/admin/pf-plans/${pfPlan.id}/duplicate`).set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(201);
            expect(res.body.id).not.toBe(pfPlan.id);
        });

        it('forbids provider from duplicating public pf plan', async () => {
            const { token } = await loginAs(ROLES.PROVIDER);
            const pfPlan = await pfPlanFactory.create(1, { provider_id: null });

            const res = await app.post(`/api/admin/pf-plans/${pfPlan.id}/duplicate`).set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(400);
        });

        it('forbids provider from duplicating another provider pf plan', async () => {
            const { user: providerB, token: tokenB } = await loginAs(ROLES.PROVIDER);
            const { token: tokenA } = await loginAs(ROLES.PROVIDER);
            const pfPlan = await pfPlanFactory.create(1);
            await pfPlan.update({ provider_id: providerB.id });

            const res = await app.post(`/api/admin/pf-plans/${pfPlan.id}/duplicate`).set('Authorization', `Bearer ${tokenA}`);

            expect(res.statusCode).toBe(400);
        });
    });
});
