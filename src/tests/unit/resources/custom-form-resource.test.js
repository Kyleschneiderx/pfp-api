import CustomFormResource from '../../../resources/custom-form-resource.js';

describe('CustomFormResource', () => {
    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            provider_id: 42,
            name: 'Patient Intake',
            identifier: '019c3b00-047e-7991-921d-35399a704d9f',
            version: 2,
            schema: { fields: [{ id: 'q_1', type: 'Input', label: 'Name' }] },
            created_at: '2026-02-05T12:00:00.000Z',
            updated_at: '2026-02-05T12:30:00.000Z',
        };

        const result = new CustomFormResource(resource).toJSON();

        expect(result).toEqual({
            id: 1,
            provider_id: 42,
            name: 'Patient Intake',
            identifier: '019c3b00-047e-7991-921d-35399a704d9f',
            version: 2,
            schema: { fields: [{ id: 'q_1', type: 'Input', label: 'Name' }] },
            has_answer: undefined,
            created_at: '2026-02-05T12:00:00.000Z',
            updated_at: '2026-02-05T12:30:00.000Z',
        });
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, provider_id: 10, name: 'Form A', schema: {}, created_at: null, updated_at: null },
            { id: 2, provider_id: null, name: 'Form B', schema: {}, created_at: null, updated_at: null },
        ];

        const result = CustomFormResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].provider_id).toBe(10);
        expect(result[1].provider_id).toBeNull();
    });
});
