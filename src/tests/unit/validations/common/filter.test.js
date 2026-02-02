import filterValidation from '../../../../middlewares/validations/common/filter.js';

const runValidation = async (query, options = {}) => {
    const validation = filterValidation({ field: 'search', ...options });
    const req = { query: { ...query } };
    const result = await validation.run(req);
    return result.errors;
};

describe('filterValidation', () => {
    it('passes when field is absent', async () => {
        const errors = await runValidation({});
        expect(errors).toHaveLength(0);
    });
    it('passes when field has value', async () => {
        const errors = await runValidation({ search: 'test' });
        expect(errors).toHaveLength(0);
    });
    it('with isString converts empty string to undefined', async () => {
        const validation = filterValidation({ field: 'q', isString: true });
        const req = { query: { q: '' } };
        await validation.run(req);
        expect(req.query.q).toBeUndefined();
    });
    it('with isInt converts value to number', async () => {
        const validation = filterValidation({ field: 'limit', isInt: true });
        const req = { query: { limit: '10' } };
        await validation.run(req);
        expect(req.query.limit).toBe(10);
    });
    it('with isInt converts empty string to undefined', async () => {
        const validation = filterValidation({ field: 'limit', isInt: true });
        const req = { query: { limit: '' } };
        await validation.run(req);
        expect(req.query.limit).toBeUndefined();
    });
});
