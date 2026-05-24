import { jest } from '@jest/globals';
/* eslint-disable-next-line import/no-named-as-default */
import mockFirebase from '../../../jest/mocks/firebase.js';
import { adminUserFactory, customFormFactory, pfPlanFactory, userFactory } from '../../../database/factories/index.js';
import { ROLES, INACTIVE_STATUS_ID } from '../../../constants/index.js';

jest.unstable_mockModule('../common/firebase/index.js', () => ({ __esModule: true, default: mockFirebase }));

const { default: app, database } = await import('../../../core/app-test.js');

describe('Admin User Feature', () => {
    let adminToken;

    beforeEach(async () => {
        await database.query('SET FOREIGN_KEY_CHECKS = 0');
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

    describe('POST /api/admin/users', () => {
        it('should create user', async () => {
            const payload = {
                email: 'newuser@example.com',
                name: 'New User',
                contact_number: '1234567890',
                birthdate: '1990-01-01',
                type_id: 1,
                gender: 'female',
            };

            const res = await app.post('/api/admin/users').set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('id');
            expect(res.body).toHaveProperty('email', payload.email);
            expect(res.body.status_id).toBe(INACTIVE_STATUS_ID);
        });
    });

    describe('GET /api/admin/users', () => {
        it('should get list of users', async () => {
            await userFactory.create(3);

            const res = await app.get('/api/admin/users').set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(res.body).toHaveProperty('page');
            expect(Array.isArray(res.body.data)).toBe(true);
        });

        it('should filter users by email', async () => {
            const user = await userFactory.create();
            const res = await app.get(`/api/admin/users?email=${user.email}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data.length).toBeGreaterThan(0);
        });

        it('should search users', async () => {
            const user = await userFactory.create();
            const res = await app.get(`/api/admin/users?search=${user.user_profile.name}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
        });
    });

    describe('GET /api/admin/users/:user', () => {
        it('should get user by id', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', user.id);
            expect(res.body).toHaveProperty('email', user.email);
        });
    });

    describe('PUT /api/admin/users/:user', () => {
        it('should update user', async () => {
            const user = await userFactory.create();
            const payload = {
                name: 'Updated Name',
                email: 'updated@example.com',
            };

            const res = await app.put(`/api/admin/users/${user.id}`).set('Authorization', `Bearer ${adminToken}`).send(payload);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('id', user.id);
        });
    });

    describe('DELETE /api/admin/users/:user', () => {
        it('should remove user', async () => {
            const user = await userFactory.create();

            const res = await app.delete(`/api/admin/users/${user.id}`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed patient.');
        });
    });

    describe('DELETE /api/admin/users/:user/photo', () => {
        it('should remove user photo', async () => {
            const user = await userFactory.create();

            const res = await app.delete(`/api/admin/users/${user.id}/photo`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Successfully removed patient photo.');
        });
    });

    describe('POST /api/admin/users/:user/invite', () => {
        it('should send invite to user', async () => {
            const user = await userFactory.create();
            await user.update({ password: null });

            const res = await app.post(`/api/admin/users/${user.id}/invite`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('msg', 'Invite email successfully sent.');
        });
    });

    describe('GET /api/admin/users/:user/pf-plan-progress', () => {
        it('should get user pf plan progress', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}/pf-plan-progress`).set('Authorization', `Bearer ${adminToken}`);

            expect([200, 400]).toContain(res.statusCode);
        });
    });

    describe('GET /api/admin/users/:user/survey', () => {
        it('should get user survey', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}/survey`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('data');
            expect(Array.isArray(res.body.data)).toBe(true);
        });
    });

    describe('GET /api/admin/users/:user/custom-forms', () => {
        const createUserFormAnswer = async (user, { name = 'Intake Form', answers = { q1: 'Yes' } } = {}) => {
            const pfPlan = await pfPlanFactory.create(1, { name: 'Test Plan' });
            const userPfPlan = await database.models.UserPfPlans.create({
                user_id: user.id,
                pf_plan_id: pfPlan.id,
                start_at: new Date(),
            });
            const pfPlanDaily = await database.models.PfPlanDailies.create({
                pf_plan_id: pfPlan.id,
                name: 'Day 1',
                day: 1,
            });
            const customForm = await customFormFactory.create(1, {
                name,
                schema: { fields: [{ id: 'q1', label: 'Question 1' }] },
            });

            const keyManager = database.models.EncryptKeys.keyManager;
            const activeKey = keyManager.getActiveKey();
            const encrypted = keyManager.encrypt(activeKey.key, Buffer.from(JSON.stringify(answers), 'utf8'));

            await database.models.UserFormAnswers.create({
                user_id: user.id,
                user_pf_plan_id: userPfPlan.id,
                pf_plan_daily_id: pfPlanDaily.id,
                custom_form_id: customForm.id,
                questions: customForm.schema,
                answers: encrypted.ciphertext,
                encrypt_meta: {
                    answers: {
                        kid: activeKey.keyId,
                        iv: encrypted.iv,
                        tag: encrypted.tag,
                    },
                },
            });

            return { pfPlan, customForm, answers };
        };

        it('returns 200 with empty paginated payload when user has no answers', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}/custom-forms`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body).toEqual({
                data: [],
                page: 1,
                page_items: 50,
                max_page: 0,
            });
        });

        it('returns paginated data when user has form answers', async () => {
            const user = await userFactory.create();
            await createUserFormAnswer(user, { name: 'Form A' });
            await createUserFormAnswer(user, { name: 'Form B', answers: { q1: 'No' } });

            const res = await app.get(`/api/admin/users/${user.id}/custom-forms?page=1&page_items=1`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveLength(1);
            expect(res.body.page).toBe(1);
            expect(res.body.page_items).toBe(1);
            expect(res.body.max_page).toBe(2);
        });

        it('returns decrypted answers and custom form metadata', async () => {
            const user = await userFactory.create();
            const { customForm, answers } = await createUserFormAnswer(user, {
                name: 'Intake Form',
                answers: { q1: 'My answer' },
            });

            const res = await app.get(`/api/admin/users/${user.id}/custom-forms`).set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.data).toHaveLength(1);

            const item = res.body.data[0];
            expect(item.answers).toEqual(answers);
            expect(item.custom_form).toMatchObject({
                id: customForm.id,
                name: 'Intake Form',
                identifier: customForm.identifier,
                version: customForm.version,
                schema: customForm.schema,
            });
            expect(item.pf_plan).toMatchObject({ name: 'Test Plan' });
            expect(item.pf_plan_daily).toMatchObject({ name: 'Day 1', day: 1 });
        });
    });

    describe('GET /api/admin/users/:user/schedule', () => {
        it('should get user schedule or error when none', async () => {
            const user = await userFactory.create();

            const res = await app.get(`/api/admin/users/${user.id}/schedule`).set('Authorization', `Bearer ${adminToken}`);

            expect([200, 500]).toContain(res.statusCode);
        });
    });
});
