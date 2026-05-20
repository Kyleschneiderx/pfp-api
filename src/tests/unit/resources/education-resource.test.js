import { jest } from '@jest/globals';
import EducationResource from '../../../resources/education-resource.js';
import Helper from '../../../utils/helper.js';

jest.spyOn(Helper, 'generateAssetUrl');

describe('EducationResource', () => {
    beforeEach(() => {
        Helper.generateAssetUrl.mockImplementation((url) => (url ? `https://cdn.example.com/${url}` : null));
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('toJSON', () => {
        it('returns education data with all fields', () => {
            const educationData = {
                id: 1,
                provider_id: 42,
                title: 'Introduction to Pelvic Health',
                description: 'Learn the basics',
                content: '<p>Content here</p>',
                status_id: 1,
                status: 'published',
                reference_pf_plan_id: 5,
                media_url: 'https://video.example.com/video.mp4',
                photo: 'education/photo.jpg',
                media_upload: 'education/video.mp4',
                categories: [
                    { id: 1, value: 'basics', description: 'Basic concepts' },
                    { id: 2, value: 'advanced', description: 'Advanced topics' },
                ],
                user_favorite_educations: [],
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-02T00:00:00Z',
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.id).toBe(1);
            expect(result.provider_id).toBe(42);
            expect(result.title).toBe('Introduction to Pelvic Health');
            expect(result.description).toBe('Learn the basics');
            expect(result.content).toBe('<p>Content here</p>');
            expect(result.status_id).toBe(1);
            expect(result.status).toBe('published');
            expect(result.reference_pf_plan_id).toBe(5);
            expect(result.media_url).toBe('https://video.example.com/video.mp4');
            expect(result.created_at).toBe('2024-01-01T00:00:00Z');
            expect(result.updated_at).toBe('2024-01-02T00:00:00Z');
        });

        it('generates asset URLs for photo and media_upload', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                photo: 'education/photo.jpg',
                media_upload: 'education/video.mp4',
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(Helper.generateAssetUrl).toHaveBeenCalledWith('education/photo.jpg');
            expect(Helper.generateAssetUrl).toHaveBeenCalledWith('education/video.mp4');
            expect(result.photo).toBe('https://cdn.example.com/education/photo.jpg');
            expect(result.media_upload).toBe('https://cdn.example.com/education/video.mp4');
        });

        it('returns null for media_url when not set', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                media_url: null,
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.media_url).toBeNull();
        });

        it('returns status when present', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                status: 'published',
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.status).toBe('published');
        });

        it('returns undefined for status when not present', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                status: null,
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.status).toBeUndefined();
        });

        it('returns is_favorite true when user has favorited', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                user_favorite_educations: [{ is_favorite: true }],
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.is_favorite).toBe(true);
        });

        it('returns is_favorite false when user_favorite_educations is empty', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                user_favorite_educations: [],
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.is_favorite).toBe(false);
        });

        it('returns is_favorite false when user_favorite_educations is undefined', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                user_favorite_educations: undefined,
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.is_favorite).toBe(false);
        });

        it('transforms categories using ContentCategoryResource', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                categories: [
                    { id: 1, value: 'cat1', description: 'Category 1' },
                    { id: 2, value: 'cat2', description: 'Category 2' },
                ],
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.categories).toHaveLength(2);
            expect(result.categories[0]).toEqual({ id: 1, value: 'cat1', description: 'Category 1' });
            expect(result.categories[1]).toEqual({ id: 2, value: 'cat2', description: 'Category 2' });
        });

        it('returns undefined for categories when not present', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                categories: null,
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.categories).toBeUndefined();
        });

        it('returns user_type_id when present in data values', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                getDataValue: jest.fn().mockImplementation((key) => {
                    if (key === 'user_type_id') return 2;
                    return null;
                }),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.user_type_id).toBe(2);
        });

        it('returns null for user_type_id when not present', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.user_type_id).toBeNull();
        });

        it('returns selected_pf_plan_id when present in data values', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                getDataValue: jest.fn().mockImplementation((key) => {
                    if (key === 'selected_pf_plan_id') return 5;
                    return null;
                }),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.selected_pf_plan_id).toBe(5);
        });

        it('returns null for selected_pf_plan_id when not present', () => {
            const educationData = {
                id: 1,
                title: 'Test',
                getDataValue: jest.fn().mockReturnValue(null),
            };

            const resource = new EducationResource(educationData);
            const result = resource.toJSON();

            expect(result.selected_pf_plan_id).toBeNull();
        });
    });

    describe('collection', () => {
        it('transforms multiple educations to JSON', () => {
            const educations = [
                { id: 1, title: 'Education 1', getDataValue: jest.fn().mockReturnValue(null) },
                { id: 2, title: 'Education 2', getDataValue: jest.fn().mockReturnValue(null) },
            ];

            const result = EducationResource.collection(educations);

            expect(result).toHaveLength(2);
            expect(result[0].title).toBe('Education 1');
            expect(result[1].title).toBe('Education 2');
        });

        it('returns empty array for null input', () => {
            const result = EducationResource.collection(null);
            expect(result).toEqual([]);
        });

        it('returns empty array for undefined input', () => {
            const result = EducationResource.collection(undefined);
            expect(result).toEqual([]);
        });
    });
});
