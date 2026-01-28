/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockS3Client, { mockS3, mockS3PreSigner } from '../../../jest/mocks/aws-s3.js';
/* eslint-disable-next-line import/no-named-as-default */
import mockAwsStorage from '../../../jest/mocks/aws-storage.js';
import { adminUserFactory, exerciseFactory } from '../../../database/factories/index.js';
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

describe('Admin Exercise Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
        await database.models.Users.destroy({ truncate: true, cascade: true });
        await database.models.UserProfiles.destroy({ truncate: true, cascade: true });
        await database.models.UserRoles.destroy({ truncate: true, cascade: true });
        await database.models.Exercises.destroy({ truncate: true, cascade: true });
        await database.query('SET FOREIGN_KEY_CHECKS = 1');

        await exerciseFactory.createCategory();
        const admin = await adminUserFactory.create(1, { role_id: ROLES.ADMIN });
        const loginRes = await app.post('/api/admin/auths/login').send({
            email: admin.email,
            password: admin.password,
        });
        adminToken = loginRes.body.token.access;
    });

    describe('POST /api/admin/exercises', () => {
        it('should return 400 when required fields missing', async () => {
            const res = await app.post('/api/admin/exercises').set('Authorization', `Bearer ${adminToken}`).send({
                name: 'Test Exercise',
                category_id: 1,
            });

            expect(res.statusCode).toBe(400);
        });
    });

    describe('GET /api/admin/exercises', () => {
        it('should get list of exercises', async () => {
            await exerciseFactory.create(2);

            const res = await app.get('/api/admin/exercises').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('page');
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(2);
        });

        it('should paginate exercises', async () => {
            await exerciseFactory.create(5);

            const res = await app.get('/api/admin/exercises?page=1&page_items=2').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data.length).toBeLessThanOrEqual(2);
        });
    });

    describe('GET /api/admin/exercises/:exercise', () => {
        it('should get exercise by id', async () => {
            const exercise = await exerciseFactory.create();

            const res = await app.get(`/api/admin/exercises/${exercise.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', exercise.id);
            expect(res.body).toHaveProperty('name', exercise.name);
        });
    });

    describe('PUT /api/admin/exercises/:exercise', () => {
        it('should update exercise', async () => {
            const exercise = await exerciseFactory.create();

            const res = await app.put(`/api/admin/exercises/${exercise.id}`).set('Authorization', `Bearer ${adminToken}`).send({
                name: 'Updated Exercise',
                category_id: 1,
                sets: 3,
                reps: 10,
                rest: 30,
            });

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', exercise.id);
            expect(res.body).toHaveProperty('name', 'Updated Exercise');
        });
    });

    describe('DELETE /api/admin/exercises/:exercise', () => {
        it('should remove exercise', async () => {
            const exercise = await exerciseFactory.create();

            const res = await app.delete(`/api/admin/exercises/${exercise.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed exercise.');
        });
    });
});
