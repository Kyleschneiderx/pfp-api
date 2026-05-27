import { jest } from '@jest/globals';
import ResourceResolver from '../../../utils/resource-resolver.js';
import * as exceptions from '../../../exceptions/index.js';

describe('ResourceResolver', () => {
    let resourceResolver;
    let mockDatabase;
    let mockLogger;

    beforeEach(() => {
        mockLogger = { error: jest.fn(), info: jest.fn() };
        mockDatabase = {
            models: {
                Users: { findByPk: jest.fn(), findOne: jest.fn() },
                Exercises: { findByPk: jest.fn(), findOne: jest.fn() },
                Practices: { findByPk: jest.fn(), findOne: jest.fn() },
                Workouts: { findByPk: jest.fn(), findOne: jest.fn() },
                PfPlans: { findByPk: jest.fn(), findOne: jest.fn() },
                Educations: { findByPk: jest.fn(), findOne: jest.fn() },
                Permissions: { findByPk: jest.fn(), findOne: jest.fn() },
                PromoCodes: { findByPk: jest.fn(), findOne: jest.fn() },
                ExerciseCategories: { findByPk: jest.fn(), findOne: jest.fn() },
                SurveyQuestionGroups: { findByPk: jest.fn(), findOne: jest.fn() },
                Meetings: { findByPk: jest.fn(), findOne: jest.fn() },
                Schedules: { findByPk: jest.fn(), findOne: jest.fn() },
                Notifications: { findByPk: jest.fn(), findOne: jest.fn() },
                BladderDiaryEntries: { findByPk: jest.fn(), findOne: jest.fn() },
                BowelDiaryEntries: { findByPk: jest.fn(), findOne: jest.fn() },
                UserAddresses: { findByPk: jest.fn(), findOne: jest.fn() },
            },
        };
        resourceResolver = new ResourceResolver({ logger: mockLogger, database: mockDatabase });
    });

    describe('_extractFieldValue', () => {
        it('returns false if field is not in params or body', () => {
            const req = { params: {}, body: {} };
            expect(resourceResolver._extractFieldValue(req, 'user')).toBe(false);
        });

        it('returns value from params when available', () => {
            const req = { params: { user: 'user-123' }, body: {} };
            expect(resourceResolver._extractFieldValue(req, 'user')).toBe('user-123');
        });

        it('returns value from body when not in params', () => {
            const req = { params: {}, body: { user: 'user-456' } };
            expect(resourceResolver._extractFieldValue(req, 'user')).toBe('user-456');
        });

        it('prefers params over body when both have the field', () => {
            const req = { params: { user: 'from-params' }, body: { user: 'from-body' } };
            expect(resourceResolver._extractFieldValue(req, 'user')).toBe('from-params');
        });
    });

    describe('_findResource', () => {
        it('finds resource by primary key when value is primitive', async () => {
            const mockResource = { id: 1, name: 'Test' };
            mockDatabase.models.Users.findByPk.mockResolvedValue(mockResource);

            const result = await resourceResolver._findResource(mockDatabase.models.Users, 1, {});
            expect(mockDatabase.models.Users.findByPk).toHaveBeenCalledWith(1, {});
            expect(result).toBe(mockResource);
        });

        it('finds resource by conditions when value is object', async () => {
            const mockResource = { id: 1, email: 'test@example.com' };
            const whereCondition = { email: 'test@example.com' };
            mockDatabase.models.Users.findOne.mockResolvedValue(mockResource);

            const result = await resourceResolver._findResource(mockDatabase.models.Users, whereCondition, {});
            expect(mockDatabase.models.Users.findOne).toHaveBeenCalledWith({ where: whereCondition });
            expect(result).toBe(mockResource);
        });

        it('throws NotFound when resource is not found', async () => {
            mockDatabase.models.Users.findByPk.mockResolvedValue(null);

            await expect(resourceResolver._findResource(mockDatabase.models.Users, 1, {})).rejects.toThrow(exceptions.NotFound);
        });
    });

    describe('user', () => {
        it('returns null when user field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.user(req);
            expect(result).toBeNull();
        });

        it('resolves user resource from params', async () => {
            const mockUser = { id: 1, email: 'test@example.com' };
            mockDatabase.models.Users.findByPk.mockResolvedValue(mockUser);

            const req = { params: { user: 1 }, body: {} };
            const result = await resourceResolver.user(req);

            expect(result).toEqual(['user', mockUser]);
        });
    });

    describe('exercise', () => {
        it('returns null when exercise field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.exercise(req);
            expect(result).toBeNull();
        });

        it('resolves exercise resource', async () => {
            const mockExercise = { id: 1, name: 'Kegel' };
            mockDatabase.models.Exercises.findByPk.mockResolvedValue(mockExercise);

            const req = { params: { exercise: 1 }, body: {} };
            const result = await resourceResolver.exercise(req);

            expect(result).toEqual(['exercise', mockExercise]);
        });
    });

    describe('practice', () => {
        it('returns null when practice field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.practice(req);
            expect(result).toBeNull();
        });

        it('resolves practice resource', async () => {
            const mockPractice = { id: 1, name: 'Daily Practice' };
            mockDatabase.models.Practices.findByPk.mockResolvedValue(mockPractice);

            const req = { params: { practice: 1 }, body: {} };
            const result = await resourceResolver.practice(req);

            expect(result).toEqual(['practice', mockPractice]);
        });
    });

    describe('workout', () => {
        it('returns null when workout field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.workout(req);
            expect(result).toBeNull();
        });

        it('resolves workout resource', async () => {
            const mockWorkout = { id: 1, name: 'Morning Workout' };
            mockDatabase.models.Workouts.findByPk.mockResolvedValue(mockWorkout);

            const req = { params: { workout: 1 }, body: {} };
            const result = await resourceResolver.workout(req);

            expect(result).toEqual(['workout', mockWorkout]);
        });
    });

    describe('pfPlan', () => {
        it('returns null when pfPlan field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.pfPlan(req);
            expect(result).toBeNull();
        });

        it('resolves pfPlan resource with paranoid false', async () => {
            const mockPfPlan = { id: 1, name: 'Beginner Plan' };
            mockDatabase.models.PfPlans.findByPk.mockResolvedValue(mockPfPlan);

            const req = { params: { pfPlan: 1 }, body: {} };
            const result = await resourceResolver.pfPlan(req);

            expect(mockDatabase.models.PfPlans.findByPk).toHaveBeenCalledWith(1, { paranoid: false });
            expect(result).toEqual(['pfPlan', mockPfPlan]);
        });
    });

    describe('education', () => {
        it('returns null when education field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.education(req);
            expect(result).toBeNull();
        });

        it('resolves education resource', async () => {
            const mockEducation = { id: 1, title: 'Introduction' };
            mockDatabase.models.Educations.findByPk.mockResolvedValue(mockEducation);

            const req = { params: { education: 1 }, body: {} };
            const result = await resourceResolver.education(req);

            expect(result).toEqual(['education', mockEducation]);
        });
    });

    describe('permission', () => {
        it('returns null when permission field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.permission(req);
            expect(result).toBeNull();
        });

        it('resolves permission resource', async () => {
            const mockPermission = { id: 1, name: 'admin' };
            mockDatabase.models.Permissions.findByPk.mockResolvedValue(mockPermission);

            const req = { params: { permission: 1 }, body: {} };
            const result = await resourceResolver.permission(req);

            expect(result).toEqual(['permission', mockPermission]);
        });
    });

    describe('promoCode', () => {
        it('returns null when promoCode field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.promoCode(req);
            expect(result).toBeNull();
        });

        it('resolves promoCode resource', async () => {
            const mockPromoCode = { id: 1, code: 'SAVE50' };
            mockDatabase.models.PromoCodes.findByPk.mockResolvedValue(mockPromoCode);

            const req = { params: { promoCode: 1 }, body: {} };
            const result = await resourceResolver.promoCode(req);

            expect(result).toEqual(['promoCode', mockPromoCode]);
        });
    });

    describe('exerciseCategory', () => {
        it('returns null when exerciseCategory field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.exerciseCategory(req);
            expect(result).toBeNull();
        });

        it('resolves exerciseCategory resource', async () => {
            const mockCategory = { id: 1, name: 'Core' };
            mockDatabase.models.ExerciseCategories.findByPk.mockResolvedValue(mockCategory);

            const req = { params: { exerciseCategory: 1 }, body: {} };
            const result = await resourceResolver.exerciseCategory(req);

            expect(result).toEqual(['exerciseCategory', mockCategory]);
        });
    });

    describe('contentCategory', () => {
        it('returns null when contentCategory field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.contentCategory(req);
            expect(result).toBeNull();
        });

        it('resolves contentCategory resource from SurveyQuestionGroups', async () => {
            const mockCategory = { id: 1, name: 'Health' };
            mockDatabase.models.SurveyQuestionGroups.findByPk.mockResolvedValue(mockCategory);

            const req = { params: { contentCategory: 1 }, body: {} };
            const result = await resourceResolver.contentCategory(req);

            expect(result).toEqual(['contentCategory', mockCategory]);
        });
    });

    describe('meeting', () => {
        it('returns null when meeting field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.meeting(req);
            expect(result).toBeNull();
        });

        it('resolves meeting by id when value is not UUID', async () => {
            const mockMeeting = { id: 1, title: 'Consultation' };
            mockDatabase.models.Meetings.findOne.mockResolvedValue(mockMeeting);

            const req = { params: { meeting: 1 }, body: {} };
            const result = await resourceResolver.meeting(req);

            expect(mockDatabase.models.Meetings.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
            expect(result).toEqual(['meeting', mockMeeting]);
        });

        it('resolves meeting by slug when value is UUID', async () => {
            const mockMeeting = { id: 1, slug: '550e8400-e29b-41d4-a716-446655440000' };
            mockDatabase.models.Meetings.findOne.mockResolvedValue(mockMeeting);

            const req = { params: { meeting: '550e8400-e29b-41d4-a716-446655440000' }, body: {} };
            const result = await resourceResolver.meeting(req);

            expect(mockDatabase.models.Meetings.findOne).toHaveBeenCalledWith({
                where: { slug: '550e8400-e29b-41d4-a716-446655440000' },
            });
            expect(result).toEqual(['meeting', mockMeeting]);
        });
    });

    describe('schedule', () => {
        it('returns null when schedule field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.schedule(req);
            expect(result).toBeNull();
        });

        it('resolves schedule resource', async () => {
            const mockSchedule = { id: 1, day: 'Monday' };
            mockDatabase.models.Schedules.findByPk.mockResolvedValue(mockSchedule);

            const req = { params: { schedule: 1 }, body: {} };
            const result = await resourceResolver.schedule(req);

            expect(result).toEqual(['schedule', mockSchedule]);
        });
    });

    describe('notification', () => {
        it('returns null when notification field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.notification(req);
            expect(result).toBeNull();
        });

        it('resolves notification resource', async () => {
            const mockNotification = { id: 1, message: 'New message' };
            mockDatabase.models.Notifications.findByPk.mockResolvedValue(mockNotification);

            const req = { params: { notification: 1 }, body: {} };
            const result = await resourceResolver.notification(req);

            expect(result).toEqual(['notification', mockNotification]);
        });
    });

    describe('bladderDiary', () => {
        it('returns null when bladderDiary field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.bladderDiary(req);
            expect(result).toBeNull();
        });

        it('resolves bladderDiary resource', async () => {
            const mockEntry = { id: 1, date: '2024-01-01' };
            mockDatabase.models.BladderDiaryEntries.findByPk.mockResolvedValue(mockEntry);

            const req = { params: { bladderDiary: 1 }, body: {} };
            const result = await resourceResolver.bladderDiary(req);

            expect(result).toEqual(['bladderDiary', mockEntry]);
        });
    });

    describe('bowelDiary', () => {
        it('returns null when bowelDiary field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.bowelDiary(req);
            expect(result).toBeNull();
        });

        it('resolves bowelDiary resource', async () => {
            const mockEntry = { id: 1, date: '2024-01-01' };
            mockDatabase.models.BowelDiaryEntries.findByPk.mockResolvedValue(mockEntry);

            const req = { params: { bowelDiary: 1 }, body: {} };
            const result = await resourceResolver.bowelDiary(req);

            expect(result).toEqual(['bowelDiary', mockEntry]);
        });
    });

    describe('address', () => {
        it('returns null when address field is not in request', async () => {
            const req = { params: {}, body: {} };
            const result = await resourceResolver.address(req);
            expect(result).toBeNull();
        });

        it('resolves address resource with paranoid false', async () => {
            const mockAddress = { id: 1, line1: '123 Main St', user_id: 1 };
            mockDatabase.models.UserAddresses.findByPk.mockResolvedValue(mockAddress);

            const req = { params: { address: 1 }, body: {} };
            const result = await resourceResolver.address(req);

            expect(mockDatabase.models.UserAddresses.findByPk).toHaveBeenCalledWith(1, { paranoid: false });
            expect(result).toEqual(['address', mockAddress]);
        });
    });
});
