import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockStripe from '../../jest/mocks/stripe.js';
import { userFactory } from '../../database/factories/index.js';
import { ROLES } from '../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/stripe/index.js', () => ({ __esModule: true, default: mockStripe }));

const { default: app, database } = await import('../../core/app-test.js');

describe('App Provider Connect Feature (v1)', () => {
    let providerToken;
    let provider;

    const loginAs = async (userRecord) => {
        const res = await app.post('/api/v1/auths/login/user').send({
            email: userRecord.email,
            password: userRecord.password,
        });
        expect(res.statusCode).toBe(200);
        return res.body.token.access;
    };

    beforeEach(async () => {
        mockStripe.accounts.create.mockResolvedValue({
            id: 'acct_test123',
            charges_enabled: false,
            payouts_enabled: false,
            details_submitted: false,
            requirements: { currently_due: ['external_account'] },
        });
        mockStripe.accounts.retrieve.mockResolvedValue({
            id: 'acct_test123',
            charges_enabled: true,
            payouts_enabled: true,
            details_submitted: true,
            requirements: { currently_due: [] },
        });
        mockStripe.accountLinks.create.mockResolvedValue({
            url: 'https://connect.stripe.com/setup/test',
            expires_at: 1893456000,
        });
        mockStripe.accounts.createLoginLink.mockResolvedValue({
            url: 'https://connect.stripe.com/express/test',
        });

        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.UserRoles.destroy({ where: {} });
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        provider = await userFactory.create();
        await database.models.UserRoles.create({ user_id: provider.id, role_id: ROLES.PROVIDER });
        providerToken = await loginAs(provider);
    });

    describe('Authorization', () => {
        it('should return 401 when no Authorization header', async () => {
            const res = await app.get('/api/v1/provider/connect/account');

            expect(res.statusCode).toBe(401);
        });

        it('should return 403 when the user is not a provider', async () => {
            const patient = await userFactory.create();
            await database.models.UserRoles.create({ user_id: patient.id, role_id: ROLES.USER });
            const patientToken = await loginAs(patient);

            const res = await app.get('/api/v1/provider/connect/account').set('Authorization', `Bearer ${patientToken}`);

            expect(res.statusCode).toBe(403);
        });
    });

    describe('POST /api/v1/provider/connect/account', () => {
        it('should create an Express account and return its status', async () => {
            const res = await app.post('/api/v1/provider/connect/account').set('Authorization', `Bearer ${providerToken}`);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('account_id', 'acct_test123');
            expect(res.body).toHaveProperty('payouts_enabled', false);
            expect(mockStripe.accounts.create).toHaveBeenCalledWith(expect.objectContaining({ type: 'express' }));

            const persisted = await database.models.Users.findOne({ where: { id: provider.id } });
            expect(persisted.stripe_account_id).toBe('acct_test123');
        });
    });

    describe('GET /api/v1/provider/connect/account', () => {
        it('should return 404 before an account exists', async () => {
            const res = await app.get('/api/v1/provider/connect/account').set('Authorization', `Bearer ${providerToken}`);

            expect(res.statusCode).toBe(404);
        });

        it('should return 200 and refreshed status after onboarding', async () => {
            await app.post('/api/v1/provider/connect/account').set('Authorization', `Bearer ${providerToken}`);

            const res = await app.get('/api/v1/provider/connect/account').set('Authorization', `Bearer ${providerToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('payouts_enabled', true);
            expect(res.body).toHaveProperty('onboarding_completed', true);
        });
    });

    describe('POST /api/v1/provider/connect/onboarding-link', () => {
        it('should return 422 before an account exists', async () => {
            const res = await app.post('/api/v1/provider/connect/onboarding-link').set('Authorization', `Bearer ${providerToken}`);

            expect(res.statusCode).toBe(422);
        });

        it('should return 201 and a hosted onboarding url', async () => {
            await app.post('/api/v1/provider/connect/account').set('Authorization', `Bearer ${providerToken}`);

            const res = await app.post('/api/v1/provider/connect/onboarding-link').set('Authorization', `Bearer ${providerToken}`);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('url', 'https://connect.stripe.com/setup/test');
        });
    });

    describe('POST /api/v1/provider/connect/dashboard-link', () => {
        it('should return 201 and an Express dashboard url', async () => {
            await app.post('/api/v1/provider/connect/account').set('Authorization', `Bearer ${providerToken}`);

            const res = await app.post('/api/v1/provider/connect/dashboard-link').set('Authorization', `Bearer ${providerToken}`);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('url', 'https://connect.stripe.com/express/test');
        });
    });
});
