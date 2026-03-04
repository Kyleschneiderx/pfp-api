import PromoCodeResource from '../../../resources/promo-code-resource.js';

describe('PromoCodeResource', () => {
    it('transforms resource to JSON with all fields', () => {
        const resource = {
            id: 1,
            code: 'PROMO50',
            times_to_claim: 100,
            total_claimed: 42,
            voucher_to_generate: 5,
            percent_off: 50,
            expires_at: '2025-12-31',
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        };

        const result = new PromoCodeResource(resource).toJSON();

        expect(result).toEqual({
            id: 1,
            code: 'PROMO50',
            times_to_claim: 100,
            total_claimed: 42,
            voucher_to_generate: 5,
            percent_off: 50,
            expires_at: '2025-12-31',
            created_at: '2024-01-01T00:00:00',
            updated_at: '2024-01-15T00:00:00',
        });
    });

    it('handles null optional fields', () => {
        const resource = {
            id: 2,
            code: 'FREEBIE',
            times_to_claim: 10,
            voucher_to_generate: 1,
            percent_off: null,
            expires_at: null,
            created_at: '2024-01-01T00:00:00',
            updated_at: null,
        };

        const result = new PromoCodeResource(resource).toJSON();

        expect(result.percent_off).toBeNull();
        expect(result.expires_at).toBeNull();
    });

    it('creates collection of resources', () => {
        const resources = [
            { id: 1, code: 'CODE1', times_to_claim: 5, voucher_to_generate: 1 },
            { id: 2, code: 'CODE2', times_to_claim: 10, voucher_to_generate: 2 },
        ];

        const result = PromoCodeResource.collection(resources);

        expect(result).toHaveLength(2);
        expect(result[0].id).toBe(1);
        expect(result[1].id).toBe(2);
    });
});
