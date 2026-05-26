import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
import { adminUserFactory, userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Schedules Feature (v1)', () => {
    let userToken;
    let user;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserAddresses.destroy({ truncate: true, cascade: true });
        await database.models.Schedules.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        user = await userFactory.create();
        await database.models.UserRoles.create({ user_id: user.id, role_id: ROLES.USER });
        const loginRes = await app.post('/api/v1/auths/login/user').send({
            email: user.email,
            password: user.password,
        });
        expect(loginRes.statusCode).toBe(200);
        userToken = loginRes.body.token.access;
    });

    const auth = () => ({ Authorization: `Bearer ${userToken}` });

    const createProviderSchedule = async ({ email, metadata, address, description }) => {
        const provider = await adminUserFactory.create(1, { role_id: ROLES.PROVIDER, email });

        await provider.update({ metadata });
        await database.models.UserAddresses.create({
            user_id: provider.id,
            ...address,
        });
        await database.models.Schedules.create({
            user_id: provider.id,
            timezone: 'UTC',
            description,
            availabilities: [{ day: 1, starts_at: '09:00:00', ends_at: '17:00:00' }],
            is_active: true,
        });

        return provider;
    };

    describe('Unauthorized access', () => {
        it('should return 401 when no Authorization header', async () => {
            const res = await app.get('/api/v1/schedules');

            expect(res.statusCode).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            const res = await app.get('/api/v1/schedules').set('Authorization', 'Bearer invalid-token');

            expect(res.statusCode).toBe(401);
        });
    });

    describe('GET /api/v1/schedules', () => {
        it('should return 200 with paginated provider schedules or 404 when none match', async () => {
            const res = await app.get('/api/v1/schedules').set(auth());

            expect([200, 404]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
                expect(res.body).toHaveProperty('page');
                expect(res.body).toHaveProperty('page_items');
                expect(res.body).toHaveProperty('max_page');
            }
            if (res.statusCode === 404) {
                expect(res.body).toHaveProperty('error');
                expect(res.body).toHaveProperty('code', 404);
            }
        });

        it('keeps the default schedule list response unchanged when location filters are not supplied', async () => {
            await createProviderSchedule({
                email: 'default-provider@example.com',
                metadata: {
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
                address: {
                    line1: '123 Main St',
                    city: 'Dallas',
                    state: 'TX',
                    postal_code: '75001',
                    country: 'USA',
                    latitude: 32.7767,
                    longitude: -96.797,
                },
                description: 'Default provider schedule',
            });

            const res = await app.get('/api/v1/schedules').set(auth());

            expect(res.statusCode).toBe(200);
            expect(res.body.data[0].distance_km).toBeUndefined();
            expect(res.body.data[0].user_profile.addresses).toBeUndefined();
            expect(res.body.data[0].user_profile.settings).toBeUndefined();
        });

        it('returns nearby provider schedules sorted by distance and includes nearby metadata', async () => {
            await createProviderSchedule({
                email: 'near-provider@example.com',
                metadata: {
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
                address: {
                    line1: '123 Main St',
                    city: 'Dallas',
                    state: 'TX',
                    postal_code: '75001',
                    country: 'USA',
                    latitude: 32.7767,
                    longitude: -96.797,
                },
                description: 'Nearest provider schedule',
            });
            await createProviderSchedule({
                email: 'far-provider@example.com',
                metadata: {
                    provider_settings: {
                        in_person_visit: false,
                    },
                },
                address: {
                    line1: '456 Oak Ave',
                    city: 'Plano',
                    state: 'TX',
                    postal_code: '75024',
                    country: 'USA',
                    latitude: 32.92,
                    longitude: -96.75,
                },
                description: 'Farther provider schedule - no in_person_visit',
            });
            await createProviderSchedule({
                email: 'outside-radius@example.com',
                metadata: {
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
                address: {
                    line1: '789 Pine Rd',
                    city: 'Houston',
                    state: 'TX',
                    postal_code: '77001',
                    country: 'USA',
                    latitude: 29.7604,
                    longitude: -95.3698,
                },
                description: 'Outside radius schedule',
            });

            const res = await app.get('/api/v1/schedules').set(auth()).query({
                latitude: 32.7767,
                longitude: -96.797,
            });

            // Only providers with in_person_visit: true should be returned when searching by location
            // And only those within the radius
            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveLength(1);
            expect(res.body.data[0].description).toBe('Nearest provider schedule');
            expect(res.body.data[0].distance_km).toBe(0);
            expect(res.body.data[0].user_profile.settings).toEqual({ in_person_visit: true });
            expect(res.body.data[0].user_profile.addresses).toEqual(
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
            // Provider with in_person_visit: false should not be returned
            const farProvider = res.body.data.find((s) => s.description === 'Farther provider schedule - no in_person_visit');
            expect(farProvider).toBeUndefined();
        });
    });
});
