import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockS3Client, { mockS3, mockS3PreSigner } from '../../../jest/mocks/aws-s3.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockAwsStorage from '../../../jest/mocks/aws-storage.js';
import { adminUserFactory, educationFactory } from '../../../database/factories/index.js';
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

describe('Admin Education Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.Educations.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/educations', () => {
        it('should return 400 when required fields missing', async () => {
            const res = await app.post('/api/admin/educations').set('Authorization', `Bearer ${adminToken}`).send({
                title: 'Test Education',
                description: 'Short.',
                content: 'Content',
                status_id: 5,
            });

            expect(res.statusCode).toBe(400);
        });
    });

    describe('GET /api/admin/educations', () => {
        it('should get list of educations', async () => {
            await educationFactory.create(2);

            const res = await app.get('/api/admin/educations').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });
    });

    describe('GET /api/admin/educations/:education', () => {
        it('should get education by id', async () => {
            const education = await educationFactory.create();

            const res = await app.get(`/api/admin/educations/${education.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', education.id);
            expect(res.body).toHaveProperty('title', education.title);
        });
    });

    describe('PUT /api/admin/educations/:education', () => {
        const updatePayload = {
            title: 'Updated Education',
            description: 'Short.',
            content: 'Content',
            status_id: 5,
        };

        async function loginAs(roleId) {
            const user = await adminUserFactory.create(1, { role_id: roleId });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: user.email,
                password: user.password,
            });
            return { user, token: loginRes.body.token.access };
        }

        it('should update education', async () => {
            const education = await educationFactory.create();

            const res = await app.put(`/api/admin/educations/${education.id}`).set('Authorization', `Bearer ${adminToken}`).send(updatePayload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', education.id);
            expect(res.body).toHaveProperty('title', 'Updated Education');
        });

        it('allows provider to update own education', async () => {
            const { user, token } = await loginAs(ROLES.PROVIDER);
            const education = await educationFactory.create(1, { title: 'Provider Education' });
            await education.update({ provider_id: user.id });

            const res = await app
                .put(`/api/admin/educations/${education.id}`)
                .set('Authorization', `Bearer ${token}`)
                .send({ ...updatePayload, title: 'Provider Updated' });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('title', 'Provider Updated');
        });

        it('forbids provider from updating another provider education', async () => {
            const { user: providerA, token: tokenA } = await loginAs(ROLES.PROVIDER);
            const { user: providerB } = await loginAs(ROLES.PROVIDER);
            const education = await educationFactory.create(1, { title: 'Provider B Education' });
            await education.update({ provider_id: providerB.id });

            const res = await app
                .put(`/api/admin/educations/${education.id}`)
                .set('Authorization', `Bearer ${tokenA}`)
                .send({ ...updatePayload, title: 'Hijacked' });

            expect(res.statusCode).toBe(400);
            expect(providerA.id).not.toBe(providerB.id);
        });

        it('forbids provider from updating public education', async () => {
            const { token } = await loginAs(ROLES.PROVIDER);
            const education = await educationFactory.create(1, { title: 'Public Education' });
            await education.update({ provider_id: null });

            const res = await app
                .put(`/api/admin/educations/${education.id}`)
                .set('Authorization', `Bearer ${token}`)
                .send({ ...updatePayload, title: 'Hijacked Public' });

            expect(res.statusCode).toBe(400);
        });

        it('allows admin to update any education', async () => {
            const { user, token } = await loginAs(ROLES.PROVIDER);
            const education = await educationFactory.create(1, { title: 'Provider Education' });
            await education.update({ provider_id: user.id });

            const res = await app
                .put(`/api/admin/educations/${education.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ ...updatePayload, title: 'Admin Updated' });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('title', 'Admin Updated');
            expect(token).toBeDefined();
        });
    });

    describe('DELETE /api/admin/educations/:education', () => {
        it('should remove education', async () => {
            const education = await educationFactory.create();

            const res = await app.delete(`/api/admin/educations/${education.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed education.');
        });
    });
});
