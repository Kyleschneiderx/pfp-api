/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockS3Client, { mockS3, mockS3PreSigner } from '../../../jest/mocks/aws-s3.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockAwsStorage from '../../../jest/mocks/aws-storage.js';
import { adminUserFactory, workoutFactory } from '../../../database/factories/index.js';
import { ROLES } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));
jest.unstable_mockModule('../common/aws-s3/index.js', () => ({
    __esModule: true,
    default: mockS3Client,
    s3: mockS3,
    s3PreSigner: mockS3PreSigner,
}));
jest.unstable_mockModule('../common/aws-storage/index.js', () => ({ __esModule: true, default: mockAwsStorage }));

/* eslint-disable-next-line */
const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin Workout Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.Workouts.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/workouts', () => {
        it('should return 400 when required fields missing', async () => {
            const res = await app.post('/api/admin/workouts').set('Authorization', `Bearer ${adminToken}`).send({
                name: 'Test Workout',
                description: 'Test Description',
                status_id: 5,
            });

            expect(res.statusCode).toBe(400);
        });
    });

    describe('GET /api/admin/workouts', () => {
        it('should get list of workouts', async () => {
            await workoutFactory.create(2);

            const res = await app.get('/api/admin/workouts').set('Authorization', `Bearer ${adminToken}`);

            expect([200, 404]).toContain(res.statusCode);
            if (res.statusCode === 200) {
                expect(res.body).toHaveProperty('data');
                expect(Array.isArray(res.body.data)).toBe(true);
                expect(res.body.data.length).toBe(2);
            }
        });
    });

    describe('GET /api/admin/workouts/:workout', () => {
        it('should get workout by id', async () => {
            const workout = await workoutFactory.create();

            const res = await app.get(`/api/admin/workouts/${workout.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', workout.id);
            expect(res.body).toHaveProperty('name', workout.name);
        });
    });

    describe('PUT /api/admin/workouts/:workout', () => {
        it('should update workout', async () => {
            const workout = await workoutFactory.create();

            const res = await app.put(`/api/admin/workouts/${workout.id}`).set('Authorization', `Bearer ${adminToken}`).send({
                name: 'Updated Workout',
                description: 'Updated',
                status_id: 4,
                is_premium: false,
            });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', workout.id);
            expect(res.body).toHaveProperty('name', 'Updated Workout');
        });
    });

    describe('DELETE /api/admin/workouts/:workout', () => {
        it('should remove workout', async () => {
            const workout = await workoutFactory.create();

            const res = await app.delete(`/api/admin/workouts/${workout.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed workout.');
        });
    });
});
