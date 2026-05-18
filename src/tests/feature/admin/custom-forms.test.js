import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory, customFormFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Custom Forms Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.CustomForms.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/custom-forms', () => {
        it('should create custom form with schema and return identifier', async () => {
            const res = await app
                .post('/api/admin/custom-forms')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    name: 'Patient Intake',
                    schema: { fields: [{ type: 'Input', label: 'Full name' }] },
                });

            expect(res.statusCode).toBe(201);
            expect(res.body.data).toHaveProperty('id');
            expect(res.body.data).toHaveProperty('identifier');
            expect(res.body.data.identifier).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
            expect(res.body.data).toHaveProperty('version', 1);
            expect(res.body.data).toHaveProperty('name', 'Patient Intake');
            expect(res.body.data.schema.fields).toHaveLength(1);
            expect(res.body.data.schema.fields[0]).toHaveProperty('id');
        });

        it('should return 400 when schema missing', async () => {
            const res = await app.post('/api/admin/custom-forms').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Test' });

            expect(res.statusCode).toBe(400);
        });
    });

    describe('GET /api/admin/custom-forms', () => {
        it('should get list of custom forms', async () => {
            await customFormFactory.create(2);

            const res = await app.get('/api/admin/custom-forms').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });
    });

    describe('provider_id scoping', () => {
        const schema = { fields: [{ type: 'Input', label: 'Field' }] };

        async function loginAs(roleId) {
            const user = await adminUserFactory.create(1, { role_id: roleId });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: user.email,
                password: user.password,
            });
            return { user, token: loginRes.body.token.access };
        }

        it('sets provider_id when created by a provider', async () => {
            const { user, token } = await loginAs(ROLES.PROVIDER);

            const res = await app.post('/api/admin/custom-forms').set('Authorization', `Bearer ${token}`).send({ name: 'Provider Form', schema });

            expect(res.statusCode).toBe(201);
            const row = await database.models.CustomForms.findByPk(res.body.data.id);
            expect(row.provider_id).toBe(user.id);
        });

        it('leaves provider_id null when created by admin', async () => {
            const res = await app.post('/api/admin/custom-forms').set('Authorization', `Bearer ${adminToken}`).send({ name: 'Admin Form', schema });

            expect(res.statusCode).toBe(201);
            const row = await database.models.CustomForms.findByPk(res.body.data.id);
            expect(row.provider_id).toBeNull();
        });

        it('scopes provider list to public and own forms; admin sees all', async () => {
            const { user: providerA, token: tokenA } = await loginAs(ROLES.PROVIDER);
            const { user: providerB, token: tokenB } = await loginAs(ROLES.PROVIDER);

            const createPublic = await app
                .post('/api/admin/custom-forms')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ name: 'Public Form', schema });
            const createA = await app.post('/api/admin/custom-forms').set('Authorization', `Bearer ${tokenA}`).send({ name: 'Form A', schema });
            const createB = await app.post('/api/admin/custom-forms').set('Authorization', `Bearer ${tokenB}`).send({ name: 'Form B', schema });

            const listA = await app.get('/api/admin/custom-forms').set('Authorization', `Bearer ${tokenA}`);
            const listB = await app.get('/api/admin/custom-forms').set('Authorization', `Bearer ${tokenB}`);
            const listAdmin = await app.get('/api/admin/custom-forms').set('Authorization', `Bearer ${adminToken}`);

            const idsA = listA.body.data.map((f) => f.id);
            expect(idsA).toHaveLength(2);
            expect(idsA).toEqual(expect.arrayContaining([createPublic.body.data.id, createA.body.data.id]));

            const idsB = listB.body.data.map((f) => f.id);
            expect(idsB).toHaveLength(2);
            expect(idsB).toEqual(expect.arrayContaining([createPublic.body.data.id, createB.body.data.id]));

            expect(listAdmin.body.data).toHaveLength(3);
            expect(listAdmin.body.data.map((f) => f.id)).toEqual(
                expect.arrayContaining([createPublic.body.data.id, createA.body.data.id, createB.body.data.id]),
            );
            expect(providerA.id).not.toBe(providerB.id);
        });
    });

    describe('GET /api/admin/custom-forms/:customForm', () => {
        it('should get custom form by id', async () => {
            const customForm = await customFormFactory.create();

            const res = await app.get(`/api/admin/custom-forms/${customForm.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveProperty('id', customForm.id);
            expect(res.body.data).toHaveProperty('identifier', customForm.identifier);
            expect(res.body.data).toHaveProperty('name', customForm.name);
        });

        it('should return 404 for non-existent id', async () => {
            const res = await app.get('/api/admin/custom-forms/99999').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(404);
        });
    });

    describe('PUT /api/admin/custom-forms/:customForm', () => {
        const schema = { fields: [{ type: 'Input', label: 'Field' }] };

        async function loginAs(roleId) {
            const user = await adminUserFactory.create(1, { role_id: roleId });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: user.email,
                password: user.password,
            });
            return { user, token: loginRes.body.token.access };
        }

        it('should update custom form', async () => {
            const customForm = await customFormFactory.create();

            const res = await app
                .put(`/api/admin/custom-forms/${customForm.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ name: 'Updated Name' });

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveProperty('id', customForm.id);
            expect(res.body.data).toHaveProperty('identifier', customForm.identifier);
            expect(res.body.data).toHaveProperty('name', 'Updated Name');
        });

        it('allows provider to update own form', async () => {
            const { user, token } = await loginAs(ROLES.PROVIDER);
            const createRes = await app.post('/api/admin/custom-forms').set('Authorization', `Bearer ${token}`).send({ name: 'Own Form', schema });

            const res = await app
                .put(`/api/admin/custom-forms/${createRes.body.data.id}`)
                .set('Authorization', `Bearer ${token}`)
                .send({ name: 'Updated Own Form' });

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveProperty('name', 'Updated Own Form');
            expect(user.id).toBeDefined();
        });

        it('forbids provider from updating another provider form', async () => {
            const { token: tokenA } = await loginAs(ROLES.PROVIDER);
            const { token: tokenB } = await loginAs(ROLES.PROVIDER);
            const createRes = await app
                .post('/api/admin/custom-forms')
                .set('Authorization', `Bearer ${tokenB}`)
                .send({ name: 'Provider B Form', schema });

            const res = await app
                .put(`/api/admin/custom-forms/${createRes.body.data.id}`)
                .set('Authorization', `Bearer ${tokenA}`)
                .send({ name: 'Hijacked' });

            expect(res.statusCode).toBe(400);
        });

        it('forbids provider from updating public form', async () => {
            const { token } = await loginAs(ROLES.PROVIDER);
            const publicForm = await customFormFactory.create(1, { provider_id: null });

            const res = await app
                .put(`/api/admin/custom-forms/${publicForm.id}`)
                .set('Authorization', `Bearer ${token}`)
                .send({ name: 'Hijacked Public' });

            expect(res.statusCode).toBe(400);
        });

        it('allows admin to update any form', async () => {
            const { token } = await loginAs(ROLES.PROVIDER);
            const createRes = await app
                .post('/api/admin/custom-forms')
                .set('Authorization', `Bearer ${token}`)
                .send({ name: 'Provider Form', schema });

            const res = await app
                .put(`/api/admin/custom-forms/${createRes.body.data.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({ name: 'Admin Updated' });

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveProperty('name', 'Admin Updated');
        });
    });

    describe('DELETE /api/admin/custom-forms/:customForm', () => {
        const schema = { fields: [{ type: 'Input', label: 'Field' }] };

        async function loginAs(roleId) {
            const user = await adminUserFactory.create(1, { role_id: roleId });
            const loginRes = await app.post('/api/admin/auths/login').send({
                email: user.email,
                password: user.password,
            });
            return { user, token: loginRes.body.token.access };
        }

        it('should remove custom form', async () => {
            const customForm = await customFormFactory.create();

            const res = await app.delete(`/api/admin/custom-forms/${customForm.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed custom form.');
        });

        it('allows provider to delete own form', async () => {
            const { token } = await loginAs(ROLES.PROVIDER);
            const createRes = await app.post('/api/admin/custom-forms').set('Authorization', `Bearer ${token}`).send({ name: 'Own Form', schema });

            const res = await app.delete(`/api/admin/custom-forms/${createRes.body.data.id}`).set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
        });

        it('forbids provider from deleting another provider form', async () => {
            const { token: tokenA } = await loginAs(ROLES.PROVIDER);
            const { token: tokenB } = await loginAs(ROLES.PROVIDER);
            const createRes = await app
                .post('/api/admin/custom-forms')
                .set('Authorization', `Bearer ${tokenB}`)
                .send({ name: 'Provider B Form', schema });

            const res = await app.delete(`/api/admin/custom-forms/${createRes.body.data.id}`).set('Authorization', `Bearer ${tokenA}`);

            expect(res.statusCode).toBe(400);
        });

        it('forbids provider from deleting public form', async () => {
            const { token } = await loginAs(ROLES.PROVIDER);
            const publicForm = await customFormFactory.create(1, { provider_id: null });

            const res = await app.delete(`/api/admin/custom-forms/${publicForm.id}`).set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(400);
        });
    });
});
