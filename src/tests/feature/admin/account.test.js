import app, { database } from '../../../core/app-test.js';
import { adminUserFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

describe('Admin Account Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserAddresses.destroy({ truncate: true, cascade: true });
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

    describe('POST /api/admin/accounts', () => {
        it('should create admin account', async () => {
            const payload = {
                email: 'newadmin@example.com',
                name: 'New Admin',
                role_id: ROLES.ADMIN,
                password: 'password1W!',
            };

            const res = await app.post('/api/admin/accounts').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('email', payload.email);
        });

        it('should create provider account', async () => {
            const payload = {
                email: 'provider@example.com',
                name: 'New Provider',
                role_id: ROLES.PROVIDER,
                password: 'password1W!',
            };

            const res = await app.post('/api/admin/accounts').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('email', payload.email);
        });
    });

    describe('GET /api/admin/accounts', () => {
        it('should get list of accounts', async () => {
            await adminUserFactory.create(2, { role_id: ROLES.ADMIN });

            const res = await app.get('/api/admin/accounts').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('page');
            expect(res.body).toHaveProperty('page_items');
            expect(Array.isArray(res.body.data)).toBe(true);
        });

        it('should paginate accounts', async () => {
            await adminUserFactory.create(5, { role_id: ROLES.ADMIN });

            const res = await app.get('/api/admin/accounts?page=1&page_items=2').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data.length).toBeLessThanOrEqual(2);
        });
    });

    describe('GET /api/admin/accounts/:user', () => {
        it('should get account by id', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.get(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', account.id);
            expect(res.body).toHaveProperty('email', account.email);
        });

        it('returns addresses and metadata-backed settings', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER });

            await account.update({
                metadata: {
                    category_id: [9],
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
            });

            await database.models.UserAddresses.create({
                user_id: account.id,
                line1: '456 Oak Ave',
                line2: 'Suite 300',
                city: 'Austin',
                state: 'TX',
                postal_code: '73301',
                country: 'USA',
                latitude: 30.2672,
                longitude: -97.7431,
            });

            const res = await app.get(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.user_profile.settings).toEqual({ in_person_visit: true });
            expect(res.body.user_profile.addresses).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        line1: '456 Oak Ave',
                        line2: 'Suite 300',
                        city: 'Austin',
                        state: 'TX',
                        postal_code: '73301',
                        country: 'USA',
                        latitude: 30.2672,
                        longitude: -97.7431,
                    }),
                ]),
            );
        });
    });

    describe('GET /api/admin/accounts/:user/addresses', () => {
        it('returns provider addresses', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER });

            await database.models.UserAddresses.create({
                user_id: account.id,
                line1: '123 Main St',
                city: 'Dallas',
                state: 'TX',
                postal_code: '75001',
                country: 'USA',
                latitude: 32.7767,
                longitude: -96.797,
            });

            const res = await app.get(`/api/admin/accounts/${account.id}/addresses`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        line1: '123 Main St',
                        city: 'Dallas',
                        state: 'TX',
                        postal_code: '75001',
                        country: 'USA',
                        latitude: 32.7767,
                        longitude: -96.797,
                    }),
                ]),
            );
        });
    });

    describe('PUT /api/admin/accounts/:user/addresses', () => {
        it('updates provider addresses', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER });

            const payload = {
                addresses: [
                    {
                        line1: '789 Pine Rd',
                        line2: '',
                        city: 'Houston',
                        state: 'TX',
                        postal_code: '77001',
                        country: 'USA',
                        latitude: 29.7604,
                        longitude: -95.3698,
                    },
                ],
            };

            const res = await app.put(`/api/admin/accounts/${account.id}/addresses`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            await account.reload({ include: [{ association: 'addresses' }] });

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        line1: '789 Pine Rd',
                        city: 'Houston',
                        state: 'TX',
                        postal_code: '77001',
                        country: 'USA',
                        latitude: 29.7604,
                        longitude: -95.3698,
                    }),
                ]),
            );
            expect(account.addresses).toHaveLength(1);
            expect(account.addresses[0].line1).toBe('789 Pine Rd');
        });
    });

    describe('GET /api/admin/accounts/:user/settings', () => {
        it('returns provider settings from metadata', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER });

            await account.update({
                metadata: {
                    category_id: [7],
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
            });

            const res = await app.get(`/api/admin/accounts/${account.id}/settings`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toEqual({ in_person_visit: true });
        });
    });

    describe('PUT /api/admin/accounts/:user/settings', () => {
        it('updates provider settings while preserving metadata', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER });

            await account.update({
                metadata: {
                    category_id: [5],
                },
            });

            const res = await app
                .put(`/api/admin/accounts/${account.id}/settings`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    settings: {
                        in_person_visit: true,
                    },
                });

            await account.reload();

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toEqual({ in_person_visit: true });
            expect(account.metadata).toEqual({
                category_id: [5],
                provider_settings: {
                    in_person_visit: true,
                },
            });
        });
    });

    describe('PUT /api/admin/accounts/:user', () => {
        it('should update account', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            await account.reload({ include: ['user_profile'] });
            const payload = {
                name: 'Updated Name',
                email: account.email,
                role_id: ROLES.ADMIN,
            };

            const res = await app.put(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', account.id);
        });

        it('preserves metadata while saving settings and addresses', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER });

            await account.update({
                metadata: {
                    category_id: [5],
                },
            });

            const payload = {
                name: 'Updated Provider',
                email: account.email,
                role_id: ROLES.PROVIDER,
                settings: {
                    in_person_visit: true,
                },
                addresses: [
                    {
                        line1: '789 Pine Rd',
                        line2: '',
                        city: 'Houston',
                        state: 'TX',
                        postal_code: '77001',
                        country: 'USA',
                        latitude: 29.7604,
                        longitude: -95.3698,
                    },
                ],
            };

            const res = await app.put(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            await account.reload({ include: [{ association: 'addresses' }] });

            expect(res.statusCode).toBe(200);
            expect(res.body.user_profile.settings).toEqual({ in_person_visit: true });
            expect(res.body.user_profile.addresses).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        line1: '789 Pine Rd',
                        city: 'Houston',
                        state: 'TX',
                        postal_code: '77001',
                        country: 'USA',
                        latitude: 29.7604,
                        longitude: -95.3698,
                    }),
                ]),
            );
            expect(account.metadata).toEqual({
                category_id: [5],
                provider_settings: {
                    in_person_visit: true,
                },
            });
            expect(account.addresses).toHaveLength(1);
            expect(account.addresses[0].line1).toBe('789 Pine Rd');
        });
    });

    describe('DELETE /api/admin/accounts/:user', () => {
        it('should remove account', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.delete(`/api/admin/accounts/${account.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed account.');
        });
    });

    describe('PUT /api/admin/accounts/:user/change-password', () => {
        it('should change account password', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const payload = {
                password: 'newpassword1W!',
            };

            const res = await app.put(`/api/admin/accounts/${account.id}/change-password`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', account.id);
        });
    });

    describe('GET /api/admin/accounts/:user/permissions', () => {
        it('should get account permissions', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.get(`/api/admin/accounts/${account.id}/permissions`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('PUT /api/admin/accounts/:user/permissions/:permission', () => {
        it('should update account permission', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
            const payload = {
                is_active: true,
            };

            const res = await app.put(`/api/admin/accounts/${account.id}/permissions/1`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('DELETE /api/admin/accounts/:user/reset-2fa', () => {
        it('should reset two-factor authentication', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.delete(`/api/admin/accounts/${account.id}/reset-2fa`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Two-factor authentication successfully reset.');
        });
    });

    describe('GET /api/admin/accounts/:user/schedule', () => {
        it('should get account schedule', async () => {
            const account = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });

            const res = await app.get(`/api/admin/accounts/${account.id}/schedule`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });
});
