import ExerciseCategoryResource from '../../../resources/exercise-category-resource.js';

describe('ExerciseCategoryResource', () => {
    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            value: 'Strength Training',
        };

        const result = new ExerciseCategoryResource(resource).toJSON();

        expect(result).toEqual({
            id: 1,
            value: 'Strength Training',
        });
    });

    it('handles null values', () => {
        const resource = {
            id: 2,
            value: null,
        };

        const result = new ExerciseCategoryResource(resource).toJSON();

        expect(result.id).toBe(2);
        expect(result.value).toBeNull();
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, value: 'Category A' },
            { id: 2, value: 'Category B' },
        ];

        const result = ExerciseCategoryResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(1);
        expect(result[1].id).toBe(2);
    });
});
