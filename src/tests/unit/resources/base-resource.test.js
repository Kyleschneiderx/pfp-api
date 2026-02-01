import BaseResource from '../../../resources/base-resource.js';

class TestResource extends BaseResource {
    toJSON() {
        return { id: this.resource.id, name: this.resource.name };
    }
}

describe('BaseResource', () => {
    describe('toJSON', () => {
        it('returns undefined when not overridden', () => {
            const resource = new BaseResource({ id: 1 });
            expect(resource.toJSON()).toBeUndefined();
        });
    });

    describe('when', () => {
        it('returns value when condition is truthy', () => {
            const resource = new TestResource({ id: 1, name: 'a' });
            expect(resource.when(true, 'yes', 'no')).toBe('yes');
        });
        it('returns fallback when condition is falsy', () => {
            const resource = new TestResource({ id: 1, name: 'a' });
            expect(resource.when(false, 'yes', 'no')).toBe('no');
        });
        it('evaluates value as function when condition is truthy', () => {
            const resource = new TestResource({ id: 1, name: 'a' });
            expect(resource.when(true, () => 'computed', 'no')).toBe('computed');
        });
        it('evaluates fallback as function when condition is falsy', () => {
            const resource = new TestResource({ id: 1, name: 'a' });
            expect(resource.when(false, 'yes', () => 'computed')).toBe('computed');
        });
    });

    describe('collection', () => {
        it('returns empty array for null/undefined', () => {
            expect(TestResource.collection(null)).toEqual([]);
            expect(TestResource.collection(undefined)).toEqual([]);
        });
        it('maps resources to JSON', () => {
            const resources = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }];
            const result = TestResource.collection(resources);
            expect(result).toEqual([{ id: 1, name: 'a' }, { id: 2, name: 'b' }]);
        });
    });
});
