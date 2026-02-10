import CustomFormResource from '../../../resources/custom-form-resource.js';

describe('CustomFormResource', () => {
    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            identifier: '018f0a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b',
            version: 2,
            name: 'Patient Intake',
            schema: { fields: [{ id: 'q_1', type: 'Input', label: 'Name' }] },
            created_at: '2026-02-05T12:00:00.000Z',
            updated_at: '2026-02-05T12:30:00.000Z',
        };

        const result = new CustomFormResource(resource).toJSON();

        expect(result).toEqual({
            id: 1,
            identifier: '018f0a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b',
            version: 2,
            name: 'Patient Intake',
            schema: { fields: [{ id: 'q_1', type: 'Input', label: 'Name' }] },
            created_at: '2026-02-05T12:00:00.000Z',
            updated_at: '2026-02-05T12:30:00.000Z',
        });
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, identifier: 'uuid-1', version: 1, name: 'Form A', schema: {}, created_at: null, updated_at: null },
            { id: 2, identifier: 'uuid-2', version: 1, name: 'Form B', schema: {}, created_at: null, updated_at: null },
        ];

        const result = CustomFormResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].identifier).toBe('uuid-1');
        expect(result[1].identifier).toBe('uuid-2');
    });
});
